using UnityEngine;
using Zwo;

/// <summary>Letters and buttons, as big as the person likes them, inside what is free of the screen.</summary>
public static class Words
{
    private static Texture2D round;

    /// <summary>The top left of what is free, with a little space around it, as GUI counts: down is more.</summary>
    public static Rect Free
    {
        get
        {
            var free = ZwoGames.SafeArea;
            var more = 16 * ZwoGames.Point;
            return new Rect(free.x + more, Screen.height - free.yMax + more, free.width - more * 2, free.height - more * 2);
        }
    }

    /// <summary>Written from <paramref name="at"/> down, in the middle. Answers with where the next line goes.</summary>
    public static float Line(string text, float at, float points, Color color)
    {
        var style = new GUIStyle { fontSize = Mathf.RoundToInt(points * ZwoGames.Point * ZwoGames.Letters), alignment = TextAnchor.UpperCenter, wordWrap = true, fontStyle = FontStyle.Bold };
        style.normal.textColor = color;
        var high = style.CalcHeight(new GUIContent(text), Free.width);
        GUI.Label(new Rect(Free.x, at, Free.width, high), text, style);
        return at + high + 6 * ZwoGames.Point;
    }

    /// <summary>A name over somebody in the game.</summary>
    public static void Name(string text, Vector2 world, Color color)
    {
        var at = Camera.main.WorldToScreenPoint(world);
        var style = new GUIStyle { fontSize = Mathf.RoundToInt(12 * ZwoGames.Point * Mathf.Min(ZwoGames.Letters, 1.3f)), alignment = TextAnchor.MiddleCenter, fontStyle = FontStyle.Bold };
        style.normal.textColor = color;
        GUI.Label(new Rect(at.x - 300, Screen.height - at.y - 20, 600, 40), text, style);
    }

    /// <summary>As big as a finger. Side by side with others: <paramref name="n"/> of <paramref name="of"/>.</summary>
    public static bool Button(string text, float at, int n, int of, Color ground, Color ink)
    {
        if (round == null)
        {
            // The middle of the circle is stretched, and its sides are not.
            round = Shapes.Disc.texture;
        }
        var point = ZwoGames.Point;
        var wide = Mathf.Min((Free.width - (of - 1) * 10 * point) / of, 190 * point);
        var high = Mathf.Max(48, 30 * ZwoGames.Letters + 16) * point;
        var from = Free.center.x - (wide * of + 10 * point * (of - 1)) / 2;
        var where = new Rect(from + n * (wide + 10 * point), at, wide, high);
        var was = GUI.color;
        GUI.color = ground;
        GUI.DrawTexture(new Rect(where.x, at, high, high), round);
        GUI.DrawTexture(new Rect(where.xMax - high, at, high, high), round);
        GUI.DrawTexture(new Rect(where.x + high / 2, at, wide - high, high), Texture2D.whiteTexture);
        GUI.color = was;
        var style = new GUIStyle { fontSize = Mathf.RoundToInt(16 * point * ZwoGames.Letters), alignment = TextAnchor.MiddleCenter, fontStyle = FontStyle.Bold };
        style.normal.textColor = ink;
        return GUI.Button(where, text, style);
    }
}
