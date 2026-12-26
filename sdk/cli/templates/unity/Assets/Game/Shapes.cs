using UnityEngine;

/// <summary>The pictures of the game, made here: every one is a circle, or a part of one.</summary>
public static class Shapes
{
    private const int Size = 256;
    public static readonly Sprite Disc = Make((far, _) => Edge(1 - far));
    public static readonly Sprite Glow = Make((far, _) => Mathf.Pow(Mathf.Clamp01(1 - far), 2));
    public static readonly Sprite Ring = Make((far, _) => Edge(1 - far) * Edge(far - 0.965f));
    /// <summary>What is painted on a top, so that it is seen to turn.</summary>
    public static readonly Sprite Paint = Make((far, turn) => Edge(0.92f - far) * Edge(far - 0.38f) * Mathf.Clamp01((Mathf.Abs(turn * 6 % 1 - 0.5f) - 0.25f) * far * 60 + 0.5f));
    /// <summary>One row of diamonds, all around.</summary>
    public static readonly Sprite Cloth = Make((far, turn) =>
        Edge((0.018f - Mathf.Abs(far - 0.93f) - Mathf.Abs(turn * 36 % 1 - 0.5f) / 36 * 6.28f * 0.93f * 0.75f) * 1f));

    /// <summary>A soft edge, about a pixel wide.</summary>
    private static float Edge(float inside) => Mathf.Clamp01(inside * Size / 2 + 0.5f);

    private static Sprite Make(System.Func<float, float, float> much)
    {
        var picture = new Texture2D(Size, Size, TextureFormat.RGBA32, false) { wrapMode = TextureWrapMode.Clamp };
        var pixels = new Color32[Size * Size];
        for (var i = 0; i < pixels.Length; i++)
        {
            var at = new Vector2(i % Size + 0.5f, i / Size + 0.5f) / (Size / 2f) - Vector2.one;
            var turn = Mathf.Atan2(at.y, at.x) / (2 * Mathf.PI) + 0.5f;
            pixels[i] = new Color32(255, 255, 255, (byte)(255 * Mathf.Clamp01(much(at.magnitude, turn))));
        }
        picture.SetPixels32(pixels);
        picture.Apply();
        return Sprite.Create(picture, new Rect(0, 0, Size, Size), new Vector2(0.5f, 0.5f), Size);
    }

    /// <summary>One of them in the game, as wide as <paramref name="wide"/>.</summary>
    public static SpriteRenderer Put(Sprite sprite, Color color, int order, float wide, Transform on = null)
    {
        var it = new GameObject(sprite.name).AddComponent<SpriteRenderer>();
        it.sprite = sprite;
        it.color = color;
        it.sortingOrder = order;
        if (on != null) it.transform.SetParent(on, false);
        it.transform.localScale = new Vector3(wide, wide, 1);
        return it;
    }
}
