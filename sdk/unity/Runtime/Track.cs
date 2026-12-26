using System;
using System.Collections.Generic;

namespace Zwo
{
    /// <summary>
    /// What a player sets arrives about twenty times a second, and never quite on time. This plays it back a moment later, going
    /// from one value to the next, so that it moves as it did on the phone it came from. All times are in milliseconds.
    /// </summary>
    internal sealed class Track
    {
        private const int Most = 12;
        private readonly List<(double time, object value)> at = new List<(double, object)>();
        // How long there is between two values, how far they come from when they should, and how long after it is drawn.
        private double step = 50, late, behind = 90, drawn;

        public Track(object first, double began)
        {
            at.Add((began, first));
            drawn = began;
        }

        /// <summary>Another value came.</summary>
        public void Push(object value, double now)
        {
            var last = at[at.Count - 1];
            var off = now - last.time - step;
            if (off > step * 2)
            {
                // It was standing still until a step ago, and was not on its way all this time.
                at.Add((now - step, last.value));
                at.Add((now, value));
            }
            else
            {
                // They were sent at an even pace, however they come: each one goes where it should have come, and only a little
                // of the difference is believed.
                late = Math.Max(late * 0.97, Math.Abs(off));
                step += off * 0.01;
                at.Add((last.time + Math.Max(1, step + off * 0.15), value));
            }
            if (at.Count > Most) at.RemoveRange(0, at.Count - Most);
        }

        /// <summary>How it is to be drawn now.</summary>
        public object Read(double now)
        {
            // A network that got worse asks for more time. It is taken little by little, where nobody sees it.
            var most = (now - drawn) * 0.05;
            behind += Math.Min(most, Math.Max(-most, step * 1.5 + late + 8 - behind));
            drawn = now;
            var when = now - behind;
            var i = at.Count - 1;
            while (i > 0 && at[i].time > when) i--;
            if (i + 1 == at.Count || when <= at[i].time) return at[i].value;
            return Between(at[i].value, at[i + 1].value, (when - at[i].time) / (at[i + 1].time - at[i].time));
        }

        /// <summary>A value between two others, for whatever is made of numbers. The rest changes at once.</summary>
        private static object Between(object a, object b, double much)
        {
            switch (b)
            {
                case double to: return a is double from ? from + (to - from) * much : b;
                case List<object> list when a is List<object> was:
                    var all = new List<object>(list.Count);
                    for (var i = 0; i < list.Count; i++) all.Add(i < was.Count ? Between(was[i], list[i], much) : list[i]);
                    return all;
                case Dictionary<string, object> fields when a is Dictionary<string, object> had:
                    var now = new Dictionary<string, object>();
                    foreach (var it in fields) now[it.Key] = Between(had.At(it.Key), it.Value, much);
                    return now;
            }
            return b;
        }
    }
}
