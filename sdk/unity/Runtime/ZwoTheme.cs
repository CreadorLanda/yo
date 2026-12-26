using System.Collections.Generic;
using UnityEngine;

namespace Zwo
{
    /// <summary>The colours of whoever plays. <see cref="ZwoGames.OnThemeChanged"/> says when they change.</summary>
    public sealed class ZwoTheme
    {
        /// <summary>The person uses the dark one.</summary>
        public bool Dark { get; private set; }
        /// <summary>The colour they chose. For what matters most: one thing at a time.</summary>
        public Color Main { get; private set; }
        /// <summary>What to write on <see cref="Main"/>.</summary>
        public Color OnMain { get; private set; }
        /// <summary>
        /// The opposite of <see cref="Main"/>, for the one other thing that has to be seen. In the violet of Zwo it is gold.
        /// </summary>
        public Color Pop { get; private set; }
        /// <summary>The floor: what is behind everything.</summary>
        public Color Ground { get; private set; }
        /// <summary>A step up from <see cref="Ground"/>: a board, a wall, a panel.</summary>
        public Color Card { get; private set; }
        /// <summary>Words and lines.</summary>
        public Color Ink { get; private set; }
        /// <summary>Words that can wait.</summary>
        public Color Dim { get; private set; }

        internal ZwoTheme(Dictionary<string, object> look)
        {
            Color Of(string name) => ColorUtility.TryParseHtmlString(look.At(name) as string ?? "", out var color) ? color : Color.gray;
            Dark = look.At("dark") is true;
            Main = Of("main");
            OnMain = Of("onMain");
            Pop = Of("pop");
            Ground = Of("ground");
            Card = Of("card");
            Ink = Of("ink");
            Dim = Of("dim");
        }
    }

    /// <summary>What the message that opened the game brought.</summary>
    public sealed class ZwoStart
    {
        /// <summary>The first name of whoever sent it.</summary>
        public string From { get; internal set; }
        /// <summary>What you gave to <see cref="ZwoGames.Share"/>. It was made on somebody else's phone: look at it before you use it.</summary>
        public ZwoData Data { get; internal set; }
        /// <summary>Friends are already waiting in a room: go straight to <see cref="ZwoGames.JoinRoom"/>.</summary>
        public bool Room { get; internal set; }
    }

    /// <summary>How a result did: the best of this person, and their place, or 0 when there is none.</summary>
    public sealed class ZwoResult
    {
        public double Best { get; internal set; }
        public int Rank { get; internal set; }
    }

    /// <summary>One line of a board.</summary>
    public sealed class ZwoScore
    {
        public int Rank { get; internal set; }
        public string Name { get; internal set; }
        public double Score { get; internal set; }
        public bool Me { get; internal set; }
    }

    /// <summary>A small touch of the phone.</summary>
    public enum ZwoTouch
    {
        /// <summary>For a step.</summary>
        Light,
        /// <summary>For a hit.</summary>
        Firm,
        /// <summary>For the good moments.</summary>
        Win,
    }

    /// <summary>A small space for this game: up to 64 KB and 64 names. It is there next time, on another phone too.</summary>
    public sealed class ZwoStorage
    {
        private readonly ILine line;
        private readonly Dictionary<string, object> all;

        internal ZwoStorage(ILine line)
        {
            this.line = line;
            all = Json.Object(Json.Read(line.Kept()));
        }

        /// <summary>Something that was kept. <paramref name="other"/> is what you get when there is nothing.</summary>
        public T Get<T>(string key, T other = default) => Json.To(all.At(key), other);

        /// <summary>
        /// Keeps a number, text, a list, or a class or struct with public fields. False, and a word in the console, when it does
        /// not fit. Null takes it out.
        /// </summary>
        public bool Set(string key, object value)
        {
            var plain = Json.From(value);
            if (plain == null)
            {
                Remove(key);
                return true;
            }
            if (!line.Keep(key, Json.Write(plain))) return false;
            all[key] = plain;
            return true;
        }

        public void Remove(string key)
        {
            all.Remove(key);
            line.Drop(key);
        }

        public IEnumerable<string> Keys => all.Keys;
    }
}
