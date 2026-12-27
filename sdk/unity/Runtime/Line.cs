#if UNITY_WEBGL && !UNITY_EDITOR
using System.Runtime.InteropServices;
#endif

namespace Zwo
{
    /// <summary>The line to the app, or to what stands in for it. Everything goes and comes as JSON.</summary>
    internal interface ILine
    {
        /// <summary>The next thing that was said, or null: <c>{ id, value }</c>, <c>{ say, look }</c> or <c>{ room }</c>.</summary>
        string Heard();
        string Look();
        string Kept();
        void Ask(int id, string what, string given);
        bool Can(string what);
        bool Keep(string key, string value);
        void Drop(string key);
        void Room(string ops);
        void Leave();
        void Haptic(string kind);
        void Progress(float done);
        void Painted();
        void Exit();
        /// <summary>How many pixels a point of the screen has.</summary>
        float Pixels { get; }
    }

#if UNITY_WEBGL && !UNITY_EDITOR
    /// <summary>In a browser: zwo-engine.js, by way of Plugins/WebGL/zwo.jslib.</summary>
    internal sealed class WebLine : ILine
    {
        [DllImport("__Internal")] private static extern int ZwoOpen();
        [DllImport("__Internal")] private static extern string ZwoHeard();
        [DllImport("__Internal")] private static extern string ZwoLook();
        [DllImport("__Internal")] private static extern string ZwoKept();
        [DllImport("__Internal")] private static extern void ZwoAsk(int id, string what, string given);
        [DllImport("__Internal")] private static extern int ZwoCan(string what);
        [DllImport("__Internal")] private static extern int ZwoKeep(string key, string value);
        [DllImport("__Internal")] private static extern void ZwoDrop(string key);
        [DllImport("__Internal")] private static extern void ZwoRoom(string ops);
        [DllImport("__Internal")] private static extern void ZwoLeave();
        [DllImport("__Internal")] private static extern void ZwoHaptic(string kind);
        [DllImport("__Internal")] private static extern void ZwoProgress(float done);
        [DllImport("__Internal")] private static extern void ZwoPainted();
        [DllImport("__Internal")] private static extern void ZwoExit();
        [DllImport("__Internal")] private static extern float ZwoPixels();

        /// <summary>False when the game was built with another WebGL template.</summary>
        public static bool IsThere() => ZwoOpen() == 1;

        public string Heard() => ZwoHeard();
        public string Look() => ZwoLook();
        public string Kept() => ZwoKept();
        public void Ask(int id, string what, string given) => ZwoAsk(id, what, given);
        public bool Can(string what) => ZwoCan(what) == 1;
        public bool Keep(string key, string value) => ZwoKeep(key, value) == 1;
        public void Drop(string key) => ZwoDrop(key);
        public void Room(string ops) => ZwoRoom(ops);
        public void Leave() => ZwoLeave();
        public void Haptic(string kind) => ZwoHaptic(kind);
        public void Progress(float done) => ZwoProgress(done);
        public void Painted() => ZwoPainted();
        public void Exit() => ZwoExit();
        public float Pixels => ZwoPixels();
    }
#endif
}
