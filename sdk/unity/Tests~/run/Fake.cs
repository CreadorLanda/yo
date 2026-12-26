// What the package and the game use of Unity, and nothing more. What is drawn is kept in a list, for a browser to draw it.
using System;
using System.Collections;
using System.Collections.Generic;
using System.Globalization;
using System.Linq;
using System.Reflection;

namespace UnityEngine
{
    public struct Vector2
    {
        public float x, y;
        public Vector2(float x, float y) { this.x = x; this.y = y; }
        public static Vector2 zero => default;
        public static Vector2 one => new Vector2(1, 1);
        public static Vector2 up => new Vector2(0, 1);
        public float magnitude => MathF.Sqrt(x * x + y * y);
        public Vector2 normalized => magnitude > 1e-5f ? this / magnitude : zero;
        public static float Dot(Vector2 a, Vector2 b) => a.x * b.x + a.y * b.y;
        public static Vector2 ClampMagnitude(Vector2 v, float most) => v.magnitude > most ? v.normalized * most : v;
        public static Vector2 Lerp(Vector2 a, Vector2 b, float t) => a + (b - a) * Mathf.Clamp01(t);
        public static Vector2 operator +(Vector2 a, Vector2 b) => new Vector2(a.x + b.x, a.y + b.y);
        public static Vector2 operator -(Vector2 a, Vector2 b) => new Vector2(a.x - b.x, a.y - b.y);
        public static Vector2 operator -(Vector2 a) => new Vector2(-a.x, -a.y);
        public static Vector2 operator *(Vector2 a, float b) => new Vector2(a.x * b, a.y * b);
        public static Vector2 operator /(Vector2 a, float b) => new Vector2(a.x / b, a.y / b);
        public static bool operator ==(Vector2 a, Vector2 b) => (a - b).magnitude < 1e-5f;
        public static bool operator !=(Vector2 a, Vector2 b) => !(a == b);
        public static implicit operator Vector3(Vector2 v) => new Vector3(v.x, v.y, 0);
        public static implicit operator Vector2(Vector3 v) => new Vector2(v.x, v.y);
        public override bool Equals(object o) => o is Vector2 v && v.x == x && v.y == y;
        public override int GetHashCode() => x.GetHashCode() ^ y.GetHashCode();
        public override string ToString() => $"({x}, {y})";
    }
    public struct Vector3
    {
        public float x, y, z;
        public Vector3(float x, float y, float z) { this.x = x; this.y = y; this.z = z; }
        public static Vector3 one => new Vector3(1, 1, 1);
        public static Vector3 operator +(Vector3 a, Vector3 b) => new Vector3(a.x + b.x, a.y + b.y, a.z + b.z);
        public static Vector3 operator *(Vector3 a, float b) => new Vector3(a.x * b, a.y * b, a.z * b);
    }
    public struct Vector4 { public float x, y, z, w; public Vector4(float x, float y, float z, float w) { this.x = x; this.y = y; this.z = z; this.w = w; } }
    public struct Vector2Int { public int x, y; public Vector2Int(int x, int y) { this.x = x; this.y = y; } }
    public struct Vector3Int { public int x, y, z; public Vector3Int(int x, int y, int z) { this.x = x; this.y = y; this.z = z; } }
    public struct Quaternion
    {
        public float x, y, z, w;
        public Quaternion(float x, float y, float z, float w) { this.x = x; this.y = y; this.z = z; this.w = w; }
        public static Quaternion Euler(float x, float y, float z) => new Quaternion(0, 0, MathF.Sin(z * MathF.PI / 360), MathF.Cos(z * MathF.PI / 360));
        public static Quaternion Normalize(Quaternion q)
        {
            var n = MathF.Sqrt(q.x * q.x + q.y * q.y + q.z * q.z + q.w * q.w);
            return new Quaternion(q.x / n, q.y / n, q.z / n, q.w / n);
        }
        public float Turn => 2 * MathF.Atan2(z, w);
        public static Vector3 operator *(Quaternion q, Vector3 v) => new Vector3(v.x * MathF.Cos(q.Turn) - v.y * MathF.Sin(q.Turn), v.x * MathF.Sin(q.Turn) + v.y * MathF.Cos(q.Turn), v.z);
    }
    public struct Color
    {
        public float r, g, b, a;
        public Color(float r, float g, float b, float a = 1) { this.r = r; this.g = g; this.b = b; this.a = a; }
        public static Color white => new Color(1, 1, 1);
        public static Color gray => new Color(0.5f, 0.5f, 0.5f);
        public static Color Lerp(Color a, Color b, float t) => new Color(a.r + (b.r - a.r) * t, a.g + (b.g - a.g) * t, a.b + (b.b - a.b) * t, a.a + (b.a - a.a) * t);
    }
    public struct Color32
    {
        public byte r, g, b, a;
        public Color32(byte r, byte g, byte b, byte a) { this.r = r; this.g = g; this.b = b; this.a = a; }
        public static implicit operator Color(Color32 c) => new Color(c.r / 255f, c.g / 255f, c.b / 255f, c.a / 255f);
        public static implicit operator Color32(Color c) => new Color32((byte)(c.r * 255), (byte)(c.g * 255), (byte)(c.b * 255), (byte)(c.a * 255));
    }
    public static class ColorUtility
    {
        public static bool TryParseHtmlString(string s, out Color color)
        {
            color = default;
            if (s.Length != 7 || !int.TryParse(s.AsSpan(1), NumberStyles.HexNumber, null, out var n)) return false;
            color = new Color32((byte)(n >> 16), (byte)(n >> 8), (byte)n, 255);
            return true;
        }
    }
    public struct Rect
    {
        public float x, y, width, height;
        public Rect(float x, float y, float width, float height) { this.x = x; this.y = y; this.width = width; this.height = height; }
        public static Rect MinMaxRect(float l, float b, float r, float t) => new Rect(l, b, r - l, t - b);
        public float xMin => x; public float yMin => y; public float xMax => x + width; public float yMax => y + height;
        public Vector2 center => new Vector2(x + width / 2, y + height / 2);
        public bool Contains(Vector2 at) => at.x >= x && at.x < xMax && at.y >= y && at.y < yMax;
    }
    public static class Mathf
    {
        public const float PI = MathF.PI;
        public static float Sin(float v) => MathF.Sin(v);
        public static float Cos(float v) => MathF.Cos(v);
        public static float Exp(float v) => MathF.Exp(v);
        public static float Pow(float a, float b) => MathF.Pow(a, b);
        public static float Abs(float v) => MathF.Abs(v);
        public static float Atan2(float a, float b) => MathF.Atan2(a, b);
        public static float Min(float a, float b) => MathF.Min(a, b);
        public static int Min(int a, int b) => Math.Min(a, b);
        public static float Max(float a, float b) => MathF.Max(a, b);
        public static int Max(int a, int b) => Math.Max(a, b);
        public static float Clamp01(float v) => Math.Clamp(v, 0, 1);
        public static float Lerp(float a, float b, float t) => a + (b - a) * Clamp01(t);
        public static float InverseLerp(float a, float b, float v) => Clamp01((v - a) / (b - a));
        public static float MoveTowards(float a, float b, float by) => MathF.Abs(b - a) <= by ? b : a + MathF.Sign(b - a) * by;
        public static int RoundToInt(float v) => (int)MathF.Round(v);
        public static int FloorToInt(float v) => (int)MathF.Floor(v);
        public static int CeilToInt(float v) => (int)MathF.Ceiling(v);
    }
    public static class Random
    {
        public static System.Random Luck = new System.Random(1);
        public static int Range(int a, int b) => Luck.Next(a, b);
    }

    public class Object
    {
        public string name = "";
        public bool Gone;
        public static void Destroy(Object it)
        {
            if (it is GameObject o)
            {
                foreach (var child in o.transform.Children.ToList()) Destroy(child.gameObject);
                o.transform.Parent?.Children.Remove(o.transform);
                Engine.All.Remove(o);
            }
            it.Gone = true;
        }
        public static void DontDestroyOnLoad(Object it) { }
        public static bool operator ==(Object a, Object b) => ReferenceEquals(a, b) || (a is null ? b.Gone : b is null && a.Gone);
        public static bool operator !=(Object a, Object b) => !(a == b);
        public override bool Equals(object o) => ReferenceEquals(this, o);
        public override int GetHashCode() => base.GetHashCode();
    }
    public enum HideFlags { HideInHierarchy }
    public sealed class GameObject : Object
    {
        public readonly Transform transform;
        public string tag = "";
        public HideFlags hideFlags;
        public readonly List<Component> Parts = new List<Component>();
        public GameObject(string name = "") { this.name = name; transform = new Transform { gameObject = this }; Engine.All.Add(this); }
        public T AddComponent<T>() where T : Component, new()
        {
            var it = new T { gameObject = this };
            Parts.Add(it);
            if (it is MonoBehaviour m) Engine.Awake(m);
            return it;
        }
    }
    public class Component : Object { public GameObject gameObject; public Transform transform => gameObject.transform; }
    public class MonoBehaviour : Component { }
    public class Transform : Component
    {
        public Vector3 localPosition, localScale = Vector3.one;
        public Quaternion localRotation = new Quaternion(0, 0, 0, 1);
        public Vector3 position { get => localPosition; set => localPosition = value; }
        public Transform Parent;
        public readonly List<Transform> Children = new List<Transform>();
        public void SetParent(Transform to, bool stay) { Parent = to; to.Children.Add(this); }
    }
    public class RectTransform : Transform { public Vector2 anchorMin, anchorMax, offsetMin, offsetMax; }

    public enum TextureFormat { RGBA32 }
    public enum TextureWrapMode { Clamp }
    public class Texture : Object { public TextureWrapMode wrapMode; public int width, height; }
    public class Texture2D : Texture
    {
        public static readonly Texture2D whiteTexture = new Texture2D(1, 1);
        public Color32[] Pixels = { new Color32(255, 255, 255, 255) };
        public Texture2D(int w, int h, TextureFormat f = default, bool mips = false) { width = w; height = h; }
        public void SetPixels32(Color32[] all) => Pixels = all;
        public void Apply() { }
    }
    public static class ImageConversion { public static bool LoadImage(this Texture2D it, byte[] bytes) => bytes.Length > 4 && bytes[0] == 0xff; }
    public sealed class Sprite : Object { public Texture2D texture; public static Sprite Create(Texture2D t, Rect r, Vector2 pivot, float per) => new Sprite { texture = t }; }
    public sealed class SpriteRenderer : Component { public Sprite sprite; public Color color; public int sortingOrder; }
    public enum CameraClearFlags { SolidColor }
    public sealed class Camera : Component
    {
        public static Camera main => Engine.All.SelectMany(o => o.Parts).OfType<Camera>().FirstOrDefault();
        public bool orthographic;
        public float orthographicSize = 5;
        public float aspect => Screen.width / (float)Screen.height;
        public Color backgroundColor;
        public CameraClearFlags clearFlags;
        public Vector3 WorldToScreenPoint(Vector3 v) => new Vector3(Screen.width / 2f + v.x * Screen.height / orthographicSize / 2, Screen.height / 2f + v.y * Screen.height / orthographicSize / 2, 0);
    }
    public sealed class AudioClip : Object { public static AudioClip Create(string n, int l, int c, int f, bool s) => new AudioClip(); public bool SetData(float[] d, int at) => true; }
    public sealed class AudioSource : Component { public AudioClip clip; public bool playOnAwake; public float pitch, volume; public void Play() { Engine.Notes++; } }
    public static class AudioListener { public static bool pause; }

    public enum TextAnchor { UpperCenter, MiddleCenter }
    public enum FontStyle { Bold }
    public sealed class GUIStyleState { public Color textColor; }
    public sealed class GUIContent { public string text; public GUIContent(string text) => this.text = text; }
    public sealed class GUIStyle
    {
        public int fontSize; public TextAnchor alignment; public bool wordWrap; public FontStyle fontStyle; public GUIStyleState normal = new GUIStyleState();
        public float CalcHeight(GUIContent it, float wide) => MathF.Ceiling(it.text.Length * fontSize * 0.55f / wide) * fontSize * 1.25f;
    }
    public static class GUI
    {
        public static Color color = Color.white;
        public static void Label(Rect at, string text, GUIStyle style) => Engine.Drawn.Add(new object[] { "text", at.x, at.y, at.width, at.height, text, style.fontSize, Engine.Css(style.normal.textColor), style.alignment == TextAnchor.MiddleCenter });
        public static void DrawTexture(Rect at, Texture2D it) => Engine.Drawn.Add(new object[] { "gui", Engine.Picture(it), at.x, at.y, at.width, at.height, Engine.Css(color) });
        public static bool Button(Rect at, string text, GUIStyle style)
        {
            Label(at, text, style);
            if (Engine.Press != text) return false;
            Engine.Press = null;
            return true;
        }
    }

    public static class Screen { public static int width = 720, height = 1280; }
    public static class Time
    {
        public static float deltaTime = 1 / 60f, fixedDeltaTime = 0.02f, time, timeScale = 1;
        public static double realtimeSinceStartupAsDouble;
    }
    public static class Input
    {
        public static bool Down, Was;
        public static Vector3 mousePosition;
        public static bool GetMouseButton(int n) => Down;
        public static bool GetMouseButtonDown(int n) => Down && !Was;
        public static float GetAxisRaw(string axis) => 0;
    }
    public enum SystemLanguage { Portuguese, English }
    public static class Application
    {
        public static bool isEditor = false;
        public static string productName = "Pião";
        public static SystemLanguage systemLanguage = SystemLanguage.Portuguese;
        public static void Quit() { }
    }
    public static class Debug
    {
        public static readonly List<string> Said = new List<string>();
        public static void Log(object it) { }
        public static void LogWarning(object it) => Said.Add($"{it}");
        public static void LogError(object it) => Said.Add($"{it}");
    }
    public static class PlayerPrefs
    {
        public static readonly Dictionary<string, string> All = new Dictionary<string, string>();
        public static string GetString(string key, string other) => All.TryGetValue(key, out var it) ? it : other;
        public static void SetString(string key, string value) => All[key] = value;
    }

    public enum RuntimeInitializeLoadType { AfterSceneLoad, BeforeSceneLoad, SubsystemRegistration }
    public sealed class RuntimeInitializeOnLoadMethodAttribute : Attribute { public readonly RuntimeInitializeLoadType When; public RuntimeInitializeOnLoadMethodAttribute(RuntimeInitializeLoadType when) => When = when; }
    public sealed class DefaultExecutionOrderAttribute : Attribute { public DefaultExecutionOrderAttribute(int n) { } }
    public sealed class RequireComponentAttribute : Attribute { public RequireComponentAttribute(Type t) { } }
    public sealed class AddComponentMenuAttribute : Attribute { public AddComponentMenuAttribute(string t) { } }
    public sealed class RangeAttribute : Attribute { public RangeAttribute(float a, float b) { } }
    public sealed class WaitForEndOfFrame { }

    /// <summary>What turns: the order in which Unity calls a script.</summary>
    public static class Engine
    {
        public static readonly List<GameObject> All = new List<GameObject>();
        public static readonly List<object[]> Drawn = new List<object[]>();
        public static readonly List<Texture2D> Pictures = new List<Texture2D>();
        public static string Press;
        public static int Notes;
        private static readonly List<MonoBehaviour> fresh = new List<MonoBehaviour>();
        private static readonly List<IEnumerator> running = new List<IEnumerator>();
        private static float owed;

        private static object Call(object it, string name) => it.GetType().GetMethod(name, BindingFlags.Instance | BindingFlags.NonPublic | BindingFlags.Public)?.Invoke(it, null);
        public static void Awake(MonoBehaviour it) { Call(it, "Awake"); Call(it, "OnEnable"); fresh.Add(it); }
        public static int Picture(Texture2D it) { if (!Pictures.Contains(it)) Pictures.Add(it); return Pictures.IndexOf(it); }
        public static string Css(Color c) => $"rgba({c.r * 255:0},{c.g * 255:0},{c.b * 255:0},{c.a.ToString("0.###", CultureInfo.InvariantCulture)})";

        /// <summary>From nothing to the first scene.</summary>
        public static void Open(params Type[] of)
        {
            All.Clear(); fresh.Clear(); running.Clear();
            Time.timeScale = 1;
            foreach (var when in new[] { RuntimeInitializeLoadType.SubsystemRegistration, RuntimeInitializeLoadType.BeforeSceneLoad, RuntimeInitializeLoadType.AfterSceneLoad })
                foreach (var type in of)
                    foreach (var method in type.GetMethods(BindingFlags.Static | BindingFlags.NonPublic | BindingFlags.Public))
                        if (method.GetCustomAttribute<RuntimeInitializeOnLoadMethodAttribute>()?.When == when) method.Invoke(null, null);
        }

        public static void Frame(float dt = 1 / 60f)
        {
            Time.realtimeSinceStartupAsDouble += dt;
            Time.deltaTime = dt * Time.timeScale;
            Time.time += Time.deltaTime;
            foreach (var it in fresh.ToList()) if (Call(it, "Start") is IEnumerator routine) running.Add(routine);
            fresh.Clear();
            List<MonoBehaviour> scripts() => All.SelectMany(o => o.Parts).OfType<MonoBehaviour>().ToList();
            for (owed += Time.deltaTime; owed >= Time.fixedDeltaTime; owed -= Time.fixedDeltaTime) foreach (var it in scripts()) Call(it, "FixedUpdate");
            foreach (var it in scripts()) Call(it, "Update");
            Input.Was = Input.Down;
            Drawn.Clear();
            foreach (var it in All.SelectMany(o => o.Parts).OfType<SpriteRenderer>().OrderBy(it => it.sortingOrder)) Draw(it);
            foreach (var it in scripts()) Call(it, "OnGUI");
            foreach (var it in running.ToList()) if (!it.MoveNext()) running.Remove(it);
        }

        private static void Draw(SpriteRenderer it)
        {
            var (x, y, turn, sx, sy) = (0f, 0f, 0f, 1f, 1f);
            for (var t = it.transform; t != null; t = t.Parent)
            {
                var (c, s) = (MathF.Cos(t.localRotation.Turn), MathF.Sin(t.localRotation.Turn));
                (x, y) = (x * t.localScale.x, y * t.localScale.y);
                (x, y) = (x * c - y * s + t.localPosition.x, x * s + y * c + t.localPosition.y);
                (turn, sx, sy) = (turn + t.localRotation.Turn, sx * t.localScale.x, sy * t.localScale.y);
            }
            Drawn.Add(new object[] { "sprite", Picture(it.sprite.texture), x, y, turn, sx, sy, Css(it.color) });
        }
    }
}
