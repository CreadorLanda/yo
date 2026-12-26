/** What stands on the ground of the square, and on the islands above it. */
export function furnish({ put, ground, coast, toPath, drift, hypot, smooth, lerp }) {
put('tree.baobab', -5.2, -2.6, { turn: 30, size: 0.95 });
put('house.small', -8.5, 11.5, { turn: 150 });
put('house.tall', 9.2, 11.8, { turn: 215 });
put('house.round', -15.5, 5.5, { turn: 100 });
put('kiosk', 7.2, 1.6, { turn: -70, color: 'mint' });
for (const [x, z, s] of [[13, -13, 1], [16.5, -10.5, 0.85], [-13.5, -16, 1.05], [-17, -13.5, 0.9], [7, -19, 0.95]]) put('tree.palm', x, z, { turn: (x * 47) % 360, size: s });
void [coast, drift, ground, hypot, lerp, smooth, toPath];
}
