using System.Collections.Generic;
using UnityEngine;

namespace Zwo
{
    /// <summary>
    /// Something that came from another phone, or that was kept. Say what it should be with <see cref="As{T}"/>, or put it
    /// straight into a variable: <c>Vector2 at = data["at"];</c>. What does not fit is the default of its type.
    /// </summary>
    public readonly struct ZwoData
    {
        internal readonly object Value;
        internal ZwoData(object value) => Value = value;

        /// <summary>There is nothing here.</summary>
        public bool IsNull => Value == null;

        /// <summary>
        /// As a number, text, a vector, a colour, a list, or a class or struct with public fields.
        /// <paramref name="other"/> is what you get when it is not one.
        /// </summary>
        public T As<T>(T other = default) => Json.To(Value, other);

        /// <summary>A field of it.</summary>
        public ZwoData this[string field] => new ZwoData((Value as Dictionary<string, object>)?.At(field));

        /// <summary>One of a list.</summary>
        public ZwoData this[int at] => new ZwoData(Value is List<object> all && at >= 0 && at < all.Count ? all[at] : null);

        /// <summary>How many there are in a list.</summary>
        public int Count => (Value as List<object>)?.Count ?? 0;

        public static implicit operator int(ZwoData it) => it.As<int>();
        public static implicit operator float(ZwoData it) => it.As<float>();
        public static implicit operator double(ZwoData it) => it.As<double>();
        public static implicit operator bool(ZwoData it) => it.As<bool>();
        public static implicit operator string(ZwoData it) => it.As<string>();
        public static implicit operator Vector2(ZwoData it) => it.As<Vector2>();
        public static implicit operator Vector3(ZwoData it) => it.As<Vector3>();

        /// <summary>As JSON.</summary>
        public override string ToString() => Json.Write(Value);
    }
}
