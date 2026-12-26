using UnityEngine;

/// <summary>A spinning top: how it moves, and how it looks.</summary>
public sealed class Top
{
    public const float Wide = 1.05f;
    private const float Push = 9, Rub = 1.5f;

    public string Title = "";
    public Vector2 At, Speed;
    /// <summary>Which way it wants to go, up to 1 long.</summary>
    public Vector2 Wish;
    public bool Out;
    public bool Dim;

    private readonly Transform all, paint;
    private readonly SpriteRenderer[] parts;
    private float turned, size = 1, lean;

    public Top(Color color, Color shade, Color pop)
    {
        all = new GameObject("Top").transform;
        var under = Shapes.Put(Shapes.Glow, new Color(shade.r, shade.g, shade.b, 0.45f), 2, 1.5f, all);
        under.transform.localPosition = new Vector3(0.07f, -0.14f, 0);
        parts = new[]
        {
            Shapes.Put(Shapes.Disc, Color.Lerp(color, shade, 0.35f), 3, 1, all),
            Shapes.Put(Shapes.Disc, color, 4, 0.9f, all),
            Shapes.Put(Shapes.Paint, Color.Lerp(color, Color.white, 0.55f), 5, 0.9f, all),
            Shapes.Put(Shapes.Disc, pop, 6, 0.3f, all),
            Shapes.Put(Shapes.Disc, Color.Lerp(pop, Color.white, 0.6f), 7, 0.1f, all),
            under,
        };
        paint = parts[2].transform;
    }

    public void Place(Vector2 at)
    {
        At = at;
        Speed = Wish = Vector2.zero;
        Out = false;
        size = 1;
    }

    /// <summary>One small step of time. <paramref name="ring"/> is how far the ring goes from the middle.</summary>
    public void Step(float dt, float ring)
    {
        if (!Out) Speed += Vector2.ClampMagnitude(Wish, 1) * (Push * dt);
        Speed *= Mathf.Exp(-Rub * dt);
        At += Speed * dt;
        Out |= At.magnitude > ring;
    }

    /// <summary>
    /// Two that touch push each other away, and the one that came faster pushes more. True when they touched. A friend's top is
    /// moved by their own phone, which feels the same knock: then <paramref name="both"/> is false, and only this one moves.
    /// </summary>
    public bool Bump(Top other, bool both)
    {
        var away = At - other.At;
        if (Out || other.Out || away.magnitude > Wide || away == Vector2.zero) return false;
        var way = away.normalized;
        var (mine, theirs) = (-Vector2.Dot(Speed, way), Vector2.Dot(other.Speed, way));
        if (mine + theirs > 0)
        {
            // What each one brought goes to the other, and a little more.
            Speed += way * (mine + theirs + 0.8f);
            if (both) other.Speed -= way * (mine + theirs + 0.8f);
        }
        var apart = way * (Wide + 0.01f - away.magnitude);
        At += both ? apart / 2 : apart;
        if (both) other.At -= apart / 2;
        return true;
    }

    public void Draw(float dt)
    {
        turned += dt * (Out ? 300 : 1100);
        // Out of the ring it falls: smaller, and gone.
        size = Mathf.MoveTowards(size, Out ? 0 : 1, dt * 2.2f);
        lean += dt * 7;
        all.localPosition = new Vector3(At.x, At.y, 0);
        all.localScale = Vector3.one * (size * Wide);
        paint.localRotation = Quaternion.Euler(0, 0, -turned);
        // The knob goes around a little, as a top does that is not quite upright.
        var tilt = new Vector3(Mathf.Cos(lean), Mathf.Sin(lean), 0) * 0.025f + (Vector3)Speed * 0.012f;
        parts[3].transform.localPosition = tilt;
        parts[4].transform.localPosition = tilt * 1.6f;
        foreach (var part in parts)
        {
            var color = part.color;
            color.a = Mathf.Min(1, size * 2) * (Dim ? 0.4f : part == parts[5] ? 0.45f : 1);
            part.color = color;
        }
    }

    public void Remove() => Object.Destroy(all.gameObject);
}
