//! The physics of a world of Zwo: Rapier, with only what a world asks of it, and spoken to in numbers.
//!
//! There is one world in each instance of the module. What goes in and what comes out passes through two small
//! blocks of memory (`floats` and `words`), so a step makes no garbage on the other side. Bodies and solids are
//! known by numbers that the other side gives out.
//!
//! Nothing here has threads, and nobody but the page that made the instance calls it.
#![allow(static_mut_refs)]

use rapier3d::parry::bounding_volume::BoundingVolume;
use rapier3d::parry::query::{ContactManifold, DefaultQueryDispatcher, PersistentQueryDispatcher, ShapeCastOptions};
use rapier3d::parry::shape::{Capsule, HeightFieldFlags, TriMeshFlags};
use rapier3d::parry::utils::Array2;
use rapier3d::prelude::*;

const FLOATS: usize = 16384;
const WORDS: usize = 2048;
/// Position, rotation, and how fast it goes and turns.
const EACH: usize = 13;

static mut F: [f32; FLOATS] = [0.0; FLOATS];
static mut U: [u32; WORDS] = [0; WORDS];
static mut ROOM: Vec<u8> = Vec::new();
static mut WORLD: Option<World> = None;

struct World {
    gravity: Vector,
    params: IntegrationParameters,
    islands: IslandManager,
    broad: BroadPhaseBvh,
    narrow: NarrowPhase,
    bodies: RigidBodySet,
    colliders: ColliderSet,
    joints: ImpulseJointSet,
    limbs: MultibodyJointSet,
    ccd: CCDSolver,
    pipeline: PhysicsPipeline,
    body: Vec<RigidBodyHandle>,
    solid: Vec<ColliderHandle>,
}

fn f() -> &'static mut [f32; FLOATS] {
    unsafe { &mut F }
}
fn u() -> &'static mut [u32; WORDS] {
    unsafe { &mut U }
}
fn world() -> &'static mut World {
    unsafe { WORLD.as_mut().unwrap_unchecked() }
}
fn vector(at: usize) -> Vector {
    let f = f();
    Vector::new(f[at], f[at + 1], f[at + 2])
}
fn write(at: usize, v: Vector) {
    let f = f();
    f[at] = v.x;
    f[at + 1] = v.y;
    f[at + 2] = v.z;
}
fn pose(at: usize) -> Pose {
    let f = f();
    Pose::from_parts(vector(at), Rotation::from_xyzw(f[at + 3], f[at + 4], f[at + 5], f[at + 6]).normalize())
}
/// What of a world is looked at: its kinds, one bit for each.
fn among(kinds: u32) -> InteractionGroups {
    InteractionGroups::new(Group::ALL, Group::from_bits_truncate(kinds), InteractionTestMode::And)
}

#[no_mangle]
pub extern "C" fn floats() -> *mut f32 {
    f().as_mut_ptr()
}
#[no_mangle]
pub extern "C" fn words() -> *mut u32 {
    u().as_mut_ptr()
}
/// Room for the points of a big shape. It is there until the next call.
#[no_mangle]
pub extern "C" fn room(bytes: usize) -> *mut u8 {
    unsafe {
        ROOM = vec![0; bytes + 8];
        let at = ROOM.as_mut_ptr();
        at.add(at.align_offset(4))
    }
}
fn room_at() -> *const u8 {
    unsafe {
        let at = ROOM.as_ptr();
        at.add(at.align_offset(4))
    }
}

/// A world with nothing in it. What was there before is gone.
#[no_mangle]
pub extern "C" fn begin(gravity: f32, dt: f32) {
    let mut params = IntegrationParameters::default();
    params.dt = dt;
    unsafe {
        WORLD = Some(World {
            gravity: Vector::new(0.0, gravity, 0.0),
            params,
            islands: IslandManager::new(),
            broad: BroadPhaseBvh::new(),
            narrow: NarrowPhase::new(),
            bodies: RigidBodySet::new(),
            colliders: ColliderSet::new(),
            joints: ImpulseJointSet::new(),
            limbs: MultibodyJointSet::new(),
            ccd: CCDSolver::new(),
            pipeline: PhysicsPipeline::new(),
            body: Vec::new(),
            solid: Vec::new(),
        });
    }
}

fn kind_of(kind: u32) -> RigidBodyType {
    match kind {
        0 => RigidBodyType::Fixed,
        1 => RigidBodyType::KinematicPositionBased,
        _ => RigidBodyType::Dynamic,
    }
}

/// A body: 0 stays, 1 is moved by whoever asks, 2 falls and rolls. In `floats`: its pose, how much the air slows it
/// down (straight and turning), and whether it is so fast that it may go through something between two steps.
#[no_mangle]
pub extern "C" fn body(n: usize, kind: u32) {
    let (w, f) = (world(), f());
    let it = RigidBodyBuilder::new(kind_of(kind))
        .pose(pose(0))
        .linear_damping(f[7])
        .angular_damping(f[8])
        .ccd_enabled(f[9] > 0.0)
        .user_data(n as u128);
    let handle = w.bodies.insert(it);
    if w.body.len() <= n {
        w.body.resize(n + 1, RigidBodyHandle::invalid());
    }
    w.body[n] = handle;
}
#[no_mangle]
pub extern "C" fn drop_body(n: usize) {
    let w = world();
    w.bodies.remove(w.body[n], &mut w.islands, &mut w.colliders, &mut w.joints, &mut w.limbs, true);
}
#[no_mangle]
pub extern "C" fn change(n: usize, kind: u32) {
    let w = world();
    if let Some(it) = w.bodies.get_mut(w.body[n]) {
        it.set_body_type(kind_of(kind), true);
    }
}

/// Something of a body that can be touched. In `floats`: where it is in the body, three measures, how much it holds on,
/// how much it bounces, and how heavy it is. Answers 0 when there is no such shape.
#[no_mangle]
pub extern "C" fn solid(n: usize, body: usize, shape: u32, kinds: u32, meets: u32, ghost: u32, points: usize, corners: usize) -> u32 {
    let (w, f) = (world(), f());
    let (a, b, c) = (f[7], f[8], f[9]);
    let list = || -> Vec<Vector> {
        let from = unsafe { core::slice::from_raw_parts(room_at() as *const f32, points * 3) };
        from.chunks_exact(3).map(|p| Vector::new(p[0], p[1], p[2])).collect()
    };
    let made = match shape {
        0 => ColliderBuilder::cuboid(a, b, c),
        1 => ColliderBuilder::ball(a),
        2 => ColliderBuilder::cylinder(b, a),
        3 => ColliderBuilder::cone(b, a),
        4 => ColliderBuilder::capsule_y(b, a),
        5 => match ColliderBuilder::convex_hull(&list()) {
            Some(it) => it,
            None => return 0,
        },
        6 => {
            let from = unsafe { core::slice::from_raw_parts(room_at().add(points * 12) as *const u32, corners) };
            let faces: Vec<[u32; 3]> = from.chunks_exact(3).map(|t| [t[0], t[1], t[2]]).collect();
            match ColliderBuilder::trimesh_with_flags(list(), faces, TriMeshFlags::FIX_INTERNAL_EDGES) {
                Ok(it) => it,
                Err(_) => return 0,
            }
        }
        _ => {
            let from = unsafe { core::slice::from_raw_parts(room_at() as *const f32, points * corners) };
            ColliderBuilder::heightfield_with_flags(
                Array2::new(points, corners, from.to_vec()),
                Vector::new(a, b, c),
                HeightFieldFlags::FIX_INTERNAL_EDGES,
            )
        }
    };
    let made = made
        .position(pose(0))
        .friction(f[10])
        .restitution(f[11])
        // A ball bounces on whatever it falls on, and a trampoline throws whatever falls on it.
        .restitution_combine_rule(CoefficientCombineRule::Max)
        .density(f[12])
        .sensor(ghost > 0)
        .collision_groups(InteractionGroups::new(
            Group::from_bits_truncate(kinds),
            Group::from_bits_truncate(meets),
            InteractionTestMode::And,
        ))
        .user_data(n as u128);
    let handle = w.colliders.insert_with_parent(made, w.body[body], &mut w.bodies);
    if w.solid.len() <= n {
        w.solid.resize(n + 1, ColliderHandle::invalid());
    }
    w.solid[n] = handle;
    1
}
#[no_mangle]
pub extern "C" fn drop_solid(n: usize) {
    let w = world();
    w.colliders.remove(w.solid[n], &mut w.islands, &mut w.bodies, true);
}
/// Whether it is there at all.
#[no_mangle]
pub extern "C" fn there(n: usize, yes: u32) {
    let w = world();
    if let Some(it) = w.bodies.get_mut(w.body[n]) {
        it.set_enabled(yes > 0);
    }
}

/// Where a body is to be. `now`: at once. Otherwise it goes there in the next step, and takes along what is on it.
#[no_mangle]
pub extern "C" fn place(n: usize, now: u32) {
    let (w, at) = (world(), pose(0));
    if let Some(it) = w.bodies.get_mut(w.body[n]) {
        if now > 0 {
            it.set_position(at, true);
        } else {
            it.set_next_kinematic_position(at);
        }
    }
}
/// How fast it goes and turns, from the first six of `floats`.
#[no_mangle]
pub extern "C" fn drive(n: usize) {
    let (w, straight, turning) = (world(), vector(0), vector(3));
    if let Some(it) = w.bodies.get_mut(w.body[n]) {
        it.set_linvel(straight, true);
        it.set_angvel(turning, true);
    }
}
/// A knock: how much, and where.
#[no_mangle]
pub extern "C" fn knock(n: usize) {
    let (w, much, at) = (world(), vector(0), vector(3));
    if let Some(it) = w.bodies.get_mut(w.body[n]) {
        it.apply_impulse_at_point(much, at, true);
    }
}
#[no_mangle]
pub extern "C" fn mass(n: usize) -> f32 {
    let w = world();
    w.bodies.get(w.body[n]).map_or(0.0, |it| it.mass())
}
#[no_mangle]
pub extern "C" fn rest(n: usize) {
    let w = world();
    if let Some(it) = w.bodies.get_mut(w.body[n]) {
        it.sleep();
    }
}
#[no_mangle]
pub extern "C" fn weight(n: usize, scale: f32) {
    let w = world();
    if let Some(it) = w.bodies.get_mut(w.body[n]) {
        it.set_gravity_scale(scale, true);
    }
}
fn tell(it: &RigidBody, at: usize) {
    let f = f();
    write(at, it.translation());
    let r = it.rotation();
    f[at + 3] = r.x;
    f[at + 4] = r.y;
    f[at + 5] = r.z;
    f[at + 6] = r.w;
    write(at + 7, it.linvel());
    write(at + 10, it.angvel());
}
/// Where it is and how it goes, in `floats`. Answers whether it is at rest.
#[no_mangle]
pub extern "C" fn read(n: usize) -> u32 {
    let w = world();
    match w.bodies.get(w.body[n]) {
        Some(it) => {
            tell(it, 0);
            it.is_sleeping() as u32
        }
        None => 1,
    }
}

/// One step. Answers how many bodies are awake: their numbers are in `words`, and how they are in `floats`.
#[no_mangle]
pub extern "C" fn step() -> usize {
    let w = world();
    w.pipeline.step(
        w.gravity,
        &w.params,
        &mut w.islands,
        &mut w.broad,
        &mut w.narrow,
        &mut w.bodies,
        &mut w.colliders,
        &mut w.joints,
        &mut w.limbs,
        &mut w.ccd,
        &(),
        &(),
    );
    let most = (FLOATS / EACH).min(WORDS);
    let mut count = 0;
    for handle in w.islands.active_bodies() {
        let it = &w.bodies[handle];
        if !it.is_dynamic() || count == most {
            continue;
        }
        u()[count] = it.user_data as u32;
        tell(it, count * EACH);
        count += 1;
    }
    count
}

fn looking<'a>(w: &'a World, kinds: u32, but: usize) -> QueryPipeline<'a> {
    let mut filter = QueryFilter::default().groups(among(kinds));
    if let Some(handle) = w.body.get(but) {
        filter = filter.exclude_rigid_body(*handle);
    }
    w.broad.as_query_pipeline(w.narrow.query_dispatcher(), &w.bodies, &w.colliders, filter)
}
fn number(w: &World, handle: ColliderHandle) -> i32 {
    w.colliders[handle].user_data as i32
}

/// The first thing on a line. In `floats`: where from and which way; and then how far, and which way it faces.
#[no_mangle]
pub extern "C" fn ray(most: f32, kinds: u32, but: usize) -> i32 {
    let w = world();
    let ray = Ray::new(vector(0), vector(3));
    match looking(w, kinds, but).cast_ray_and_get_normal(&ray, most, true) {
        Some((handle, hit)) => {
            f()[0] = exactly(&w.colliders[handle], &ray, hit.normal).unwrap_or(hit.time_of_impact);
            write(1, hit.normal);
            number(w, handle)
        }
        None => -1,
    }
}
/// Where a line meets a post is found by trying nearer and nearer, and is a few millimetres off: enough for whoever stands on
/// one to be seen trembling. Its flat ends are a plane, and there it can be said exactly.
fn exactly(it: &Collider, ray: &Ray, normal: Vector) -> Option<f32> {
    let half = it.shape().as_cylinder()?.half_height;
    let up = it.rotation() * Vector::new(0.0, 1.0, 0.0);
    let side = normal.dot(up);
    let goes = ray.dir.dot(up);
    if side.abs() < 0.999 || goes.abs() < 1e-4 {
        return None;
    }
    Some(((it.translation() - ray.origin).dot(up) + half * side.signum()) / goes)
}

/// Somebody who goes that way: an upright body, round at both ends. In `floats`: the middle of it, how far it wants to
/// go, its radius and half of what is straight in it; and then which part of that it can go, which way what stopped it
/// faces, and where they touched.
#[no_mangle]
pub extern "C" fn cast(kinds: u32, but: usize) -> i32 {
    let (w, f) = (world(), f());
    let (at, by) = (vector(0), vector(3));
    let shape: Box<dyn Shape> = if f[7] > 0.0 { Box::new(Capsule::new_y(f[7], f[6])) } else { Box::new(Ball::new(f[6])) };
    let how = ShapeCastOptions {
        max_time_of_impact: 1.0,
        target_distance: 0.0,
        stop_at_penetration: false,
        compute_impact_geometry_on_penetration: true,
    };
    match looking(w, kinds, but).cast_shape(&Pose::from_translation(at), by, shape.as_ref(), how) {
        Some((handle, hit)) => {
            f[0] = hit.time_of_impact;
            write(1, hit.normal1);
            write(4, hit.witness1);
            number(w, handle)
        }
        None => -1,
    }
}

/// All that is within `reach` of somebody. In `floats`: the middle of them, their radius, half of what is straight in
/// them, and the reach. Answers how many there are: seven numbers for each, which way it faces, how far away it is
/// (below zero when they are in each other) and where; and in `words` which solid it is.
#[no_mangle]
pub extern "C" fn near(kinds: u32, but: usize) -> usize {
    let (w, f) = (world(), f());
    let (at, reach) = (Pose::from_translation(vector(0)), f[5]);
    let shape: Box<dyn Shape> = if f[4] > 0.0 { Box::new(Capsule::new_y(f[4], f[3])) } else { Box::new(Ball::new(f[3])) };
    let around = shape.compute_aabb(&at).loosened(reach);
    let dispatcher = DefaultQueryDispatcher;
    let mut count = 0;
    let mut found: Vec<ContactManifold<(), ()>> = Vec::new();
    for (handle, it) in looking(w, kinds, but).intersect_aabb_conservative(around) {
        found.clear();
        let from = it.position();
        if dispatcher.contact_manifolds(&from.inv_mul(&at), it.shape(), shape.as_ref(), reach, &mut found, &mut None).is_err() {
            continue;
        }
        for face in &found {
            let Some(point) = face.points.iter().min_by(|a, b| a.dist.total_cmp(&b.dist)) else { continue };
            if point.dist > reach || count == 64 {
                continue;
            }
            let inner = face.subshape_pos1.map_or(*from, |p| from * p);
            write(count * 7, inner.rotation * face.local_n1);
            f[count * 7 + 3] = point.dist;
            write(count * 7 + 4, inner * point.local_p1);
            u()[count] = number(w, handle) as u32;
            count += 1;
        }
    }
    count
}
