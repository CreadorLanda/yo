using System;
using System.Collections.Generic;
using UnityEngine;

namespace Zwo
{
    /// <summary>Somebody in a room. It is the same object for as long as they are there.</summary>
    public sealed class ZwoPlayer
    {
        private static readonly Color32[] Seats =
        {
            new Color32(0x78, 0x56, 0xe5, 255), new Color32(0xfe, 0x9e, 0x0e, 255), new Color32(0x59, 0x9e, 0xfe, 255), new Color32(0xf8, 0x51, 0x02, 255),
            new Color32(0x13, 0x99, 0x87, 255), new Color32(0xe8, 0x64, 0xc5, 255), new Color32(0x41, 0xce, 0x84, 255), new Color32(0xa3, 0x50, 0x3a, 255),
        };

        /// <summary>The same each time this person plays this game, and another one in every other game.</summary>
        public string Id { get; internal set; }
        /// <summary>Their first name.</summary>
        public string Name { get; internal set; }
        /// <summary>A small picture, or null when they show none.</summary>
        public Texture2D Avatar { get; private set; }
        /// <summary>
        /// What their character looks like in 3D games, as they made it in Zwo: a short text, and empty when the game does not know
        /// who they are. docs/tech/worlds.md says how it is read.
        /// </summary>
        public string Look { get; internal set; } = "";
        /// <summary>Where they sit, from 0 on, and -1 when they only watch.</summary>
        public int Seat { get; internal set; } = -1;
        /// <summary>They came to watch: they see everything and change nothing.</summary>
        public bool Watching => Seat < 0;
        /// <summary>
        /// Their network fell, or their phone is showing something else. They may be back: their seat is kept for 45 seconds.
        /// </summary>
        public bool Away { get; internal set; }
        /// <summary>A colour of their own, the same on every phone.</summary>
        public Color Color => Watching ? new Color32(0x88, 0x88, 0x99, 255) : Seats[Seat % Seats.Length];
        public bool IsMe { get; internal set; }
        public bool IsHost { get; internal set; }

        internal readonly Ordered<object> Own = new Ordered<object>();
        private readonly Dictionary<string, Track> tracks = new Dictionary<string, Track>();
        /// <summary>What is set here goes to the room, and only for whoever is playing on this phone.</summary>
        internal Action<string, object> Write;
        private string shown = "";

        internal ZwoPlayer() { }

        /// <summary>Something that this player set. <paramref name="other"/> is what you get when there is nothing.</summary>
        public T Get<T>(string key, T other = default) => Json.To(Own.At(key), other);

        /// <summary>
        /// Sets something of yours that everybody sees, like where you are: <c>room.Me.Set("at", position)</c>. Only for
        /// <see cref="ZwoRoom.Me"/>. Call it in every frame if you like: only the last value travels, about twenty times a
        /// second. With null it is taken out.
        /// </summary>
        public void Set(string key, object value)
        {
            if (Write != null) Write(key, value);
            else Debug.LogWarning("Zwo: only room.Me can be set. For everybody there is room.Set.");
        }

        /// <summary>
        /// Something that a player sets, as it should be drawn in this frame. The others say where they are about twenty times a
        /// second, and a screen shows sixty: this goes from one value to the next without steps. For yourself, it is what you set.
        /// </summary>
        public T Smooth<T>(string key, T other = default)
        {
            if (IsMe || !Own.TryGetValue(key, out var value)) return Get(key, other);
            var now = ZwoRoom.Now();
            if (!tracks.TryGetValue(key, out var track)) tracks[key] = track = new Track(value, now);
            return Json.To(track.Read(now), other);
        }

        internal void Put(string key, object value, double now)
        {
            if (value == null)
            {
                Own.Remove(key);
                tracks.Remove(key);
                return;
            }
            Own[key] = value;
            if (tracks.TryGetValue(key, out var track)) track.Push(value, now);
        }

        /// <summary>The picture comes inside the message itself: <c>data:image/jpeg;base64,…</c>.</summary>
        internal void Show(string address)
        {
            if ((address ?? "") == shown) return;
            shown = address ?? "";
            Avatar = null;
            var at = shown.IndexOf(";base64,", StringComparison.Ordinal);
            if (at < 0) return;
            try
            {
                var picture = new Texture2D(2, 2);
                if (picture.LoadImage(Convert.FromBase64String(shown.Substring(at + 8)))) Avatar = picture;
            }
            catch (FormatException)
            {
                // A picture that is none is none.
            }
        }

        public override string ToString() => Name;
    }
}
