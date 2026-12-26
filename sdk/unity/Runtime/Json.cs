using System;
using System.Collections;
using System.Collections.Generic;
using System.Globalization;
using System.Reflection;
using System.Text;
using UnityEngine;

namespace Zwo
{
    /// <summary>
    /// JSON, and what is made of it. Unity's own knows no lists and no dictionaries by themselves, and what travels in a room is
    /// often just that. A value is null, a bool, a double, a string, a list or a dictionary.
    /// </summary>
    internal static class Json
    {
        private const int Deepest = 32;
        private static readonly CultureInfo Plain = CultureInfo.InvariantCulture;

        // ---- text

        public static string Write(object value)
        {
            var to = new StringBuilder();
            Write(to, value);
            return to.ToString();
        }

        private static void Write(StringBuilder to, object value)
        {
            switch (value)
            {
                case null: to.Append("null"); break;
                case bool yes: to.Append(yes ? "true" : "false"); break;
                case double number: to.Append(number.ToString("R", Plain)); break;
                case string text: Quote(to, text); break;
                case List<object> list:
                    to.Append('[');
                    for (var i = 0; i < list.Count; i++)
                    {
                        if (i > 0) to.Append(',');
                        Write(to, list[i]);
                    }
                    to.Append(']');
                    break;
                case Dictionary<string, object> all:
                    to.Append('{');
                    var first = true;
                    foreach (var it in all)
                    {
                        if (!first) to.Append(',');
                        first = false;
                        Quote(to, it.Key);
                        to.Append(':');
                        Write(to, it.Value);
                    }
                    to.Append('}');
                    break;
            }
        }

        private static void Quote(StringBuilder to, string text)
        {
            to.Append('"');
            foreach (var c in text)
            {
                if (c == '"' || c == '\\') to.Append('\\').Append(c);
                else if (c == '\n') to.Append("\\n");
                else if (c < ' ') to.Append("\\u").Append(((int)c).ToString("x4"));
                else to.Append(c);
            }
            to.Append('"');
        }

        /// <summary>Null for what is not JSON, as for null.</summary>
        public static object Read(string text)
        {
            var at = 0;
            try
            {
                return string.IsNullOrEmpty(text) ? null : Read(text, ref at, 0);
            }
            catch (FormatException)
            {
                return null;
            }
        }

        private static object Read(string s, ref int at, int deep)
        {
            if (deep > Deepest * 2) throw new FormatException();
            Skip(s, ref at);
            switch (Next(s, at))
            {
                case '{':
                {
                    var all = new Dictionary<string, object>();
                    at++;
                    for (Skip(s, ref at); Next(s, at) != '}'; Skip(s, ref at))
                    {
                        var key = Text(s, ref at);
                        Skip(s, ref at);
                        if (Next(s, at++) != ':') throw new FormatException();
                        all[key] = Read(s, ref at, deep + 1);
                        Skip(s, ref at);
                        if (Next(s, at) == ',') at++;
                        else if (Next(s, at) != '}') throw new FormatException();
                    }
                    at++;
                    return all;
                }
                case '[':
                {
                    var list = new List<object>();
                    at++;
                    for (Skip(s, ref at); Next(s, at) != ']'; Skip(s, ref at))
                    {
                        list.Add(Read(s, ref at, deep + 1));
                        Skip(s, ref at);
                        if (Next(s, at) == ',') at++;
                        else if (Next(s, at) != ']') throw new FormatException();
                    }
                    at++;
                    return list;
                }
                case '"': return Text(s, ref at);
                case 't': return Word(s, ref at, "true", true);
                case 'f': return Word(s, ref at, "false", false);
                case 'n': return Word(s, ref at, "null", null);
            }
            var from = at;
            while (at < s.Length && "+-0123456789.eE".IndexOf(s[at]) >= 0) at++;
            return double.Parse(s.Substring(from, at - from), NumberStyles.Float, Plain);
        }

        private static char Next(string s, int at) => at < s.Length ? s[at] : throw new FormatException();

        private static void Skip(string s, ref int at)
        {
            while (at < s.Length && char.IsWhiteSpace(s[at])) at++;
        }

        private static object Word(string s, ref int at, string word, object value)
        {
            if (string.CompareOrdinal(s, at, word, 0, word.Length) != 0) throw new FormatException();
            at += word.Length;
            return value;
        }

        private static string Text(string s, ref int at)
        {
            if (Next(s, at++) != '"') throw new FormatException();
            var text = new StringBuilder();
            for (char c; (c = Next(s, at++)) != '"';)
            {
                if (c != '\\')
                {
                    text.Append(c);
                    continue;
                }
                c = Next(s, at++);
                if (c == 'u')
                {
                    if (at + 4 > s.Length) throw new FormatException();
                    text.Append((char)int.Parse(s.Substring(at, 4), NumberStyles.HexNumber, Plain));
                    at += 4;
                }
                else text.Append(c == 'n' ? '\n' : c == 't' ? '\t' : c == 'r' ? '\r' : c == 'b' ? '\b' : c == 'f' ? '\f' : c);
            }
            return text.ToString();
        }

        // ---- the values of a game

        /// <summary>
        /// As it goes: numbers, text, lists, dictionaries, vectors and colours, and classes and structs by their public fields.
        /// Always a copy, for what the game goes on changing is not what was said.
        /// </summary>
        public static object From(object value, int deep = 0)
        {
            if (deep > Deepest)
            {
                Debug.LogWarning("Zwo: this goes round in circles, or is too deep to be sent.");
                return null;
            }
            object List(params float[] all)
            {
                var list = new List<object>(all.Length);
                foreach (var it in all) list.Add(Whole(it));
                return list;
            }
            switch (value)
            {
                case null: return null;
                case bool _: return value;
                case string _: return value;
                case char c: return c.ToString();
                case ZwoData data: return From(data.Value, deep);
                case Enum it: return Convert.ToDouble(it, Plain);
                case float number: return Whole(number);
                case Vector2 v: return List(v.x, v.y);
                case Vector3 v: return List(v.x, v.y, v.z);
                case Vector4 v: return List(v.x, v.y, v.z, v.w);
                case Quaternion v: return List(v.x, v.y, v.z, v.w);
                case Color v: return List(v.r, v.g, v.b, v.a);
                case Color32 v: return From((Color)v);
                case Vector2Int v: return List(v.x, v.y);
                case Vector3Int v: return List(v.x, v.y, v.z);
                case IDictionary all:
                {
                    var plain = new Dictionary<string, object>();
                    foreach (DictionaryEntry it in all) plain[Convert.ToString(it.Key, Plain)] = From(it.Value, deep + 1);
                    return plain;
                }
                case IEnumerable all:
                {
                    var list = new List<object>();
                    foreach (var it in all) list.Add(From(it, deep + 1));
                    return list;
                }
            }
            var type = value.GetType();
            if (type.IsPrimitive || value is decimal)
            {
                var number = Convert.ToDouble(value, Plain);
                if (!double.IsNaN(number) && !double.IsInfinity(number)) return number;
                Debug.LogWarning("Zwo: NaN and infinity cannot be sent.");
                return null;
            }
            if (value is UnityEngine.Object || value is Delegate)
            {
                Debug.LogWarning($"Zwo: a {type.Name} cannot be sent or kept. Send what is needed to make it again.");
                return null;
            }
            var fields = new Dictionary<string, object>();
            foreach (var field in type.GetFields(BindingFlags.Instance | BindingFlags.Public)) fields[field.Name] = From(field.GetValue(value), deep + 1);
            return fields;
        }

        /// <summary>A float as it is read, 0.1 and not 0.10000000149011612.</summary>
        private static object Whole(float number)
        {
            if (float.IsNaN(number) || float.IsInfinity(number))
            {
                Debug.LogWarning("Zwo: NaN and infinity cannot be sent.");
                return null;
            }
            return double.Parse(number.ToString("R", Plain), Plain);
        }

        /// <summary>Into what the game asks for. It may come from another phone, so what does not fit is <paramref name="other"/>.</summary>
        public static T To<T>(object value, T other)
        {
            if (value == null) return other;
            try
            {
                return To(value, typeof(T)) is T it ? it : other;
            }
            catch (Exception e) when (e is FormatException || e is InvalidCastException || e is OverflowException || e is MissingMethodException || e is ArgumentException)
            {
                return other;
            }
        }

        private static object To(object value, Type type)
        {
            if (type == typeof(object) || value == null) return value;
            if (type == typeof(ZwoData)) return new ZwoData(value);
            type = Nullable.GetUnderlyingType(type) ?? type;
            if (type == typeof(string)) return value as string ?? (value is double n ? n.ToString(Plain) : throw new FormatException());
            if (type == typeof(bool)) return value is bool yes ? yes : throw new FormatException();
            if (type.IsEnum) return Enum.ToObject(type, (long)Number(value));
            if (type.IsPrimitive || type == typeof(decimal)) return Convert.ChangeType(type == typeof(float) || type == typeof(double) ? Number(value) : Math.Round(Number(value)), type, Plain);
            if (value is List<object> list)
            {
                float At(int i) => i < list.Count ? (float)Number(list[i]) : throw new FormatException();
                if (type == typeof(Vector2)) return new Vector2(At(0), At(1));
                if (type == typeof(Vector3)) return new Vector3(At(0), At(1), At(2));
                if (type == typeof(Vector4)) return new Vector4(At(0), At(1), At(2), At(3));
                if (type == typeof(Quaternion)) return Quaternion.Normalize(new Quaternion(At(0), At(1), At(2), At(3)));
                if (type == typeof(Color)) return new Color(At(0), At(1), At(2), At(3));
                if (type == typeof(Color32)) return (Color32)new Color(At(0), At(1), At(2), At(3));
                if (type == typeof(Vector2Int)) return new Vector2Int((int)At(0), (int)At(1));
                if (type == typeof(Vector3Int)) return new Vector3Int((int)At(0), (int)At(1), (int)At(2));
                if (type.IsArray)
                {
                    var all = Array.CreateInstance(type.GetElementType()!, list.Count);
                    for (var i = 0; i < list.Count; i++) all.SetValue(To(list[i], type.GetElementType()), i);
                    return all;
                }
                if (Activator.CreateInstance(type) is IList into && type.IsGenericType)
                {
                    foreach (var it in list) into.Add(To(it, type.GetGenericArguments()[0]));
                    return into;
                }
                throw new FormatException();
            }
            if (!(value is Dictionary<string, object> fields)) throw new FormatException();
            var made = Activator.CreateInstance(type);
            if (made is IDictionary dictionary)
            {
                var of = type.GetGenericArguments();
                foreach (var it in fields) dictionary[Convert.ChangeType(it.Key, of[0], Plain)] = To(it.Value, of[1]);
                return made;
            }
            var known = 0;
            foreach (var field in type.GetFields(BindingFlags.Instance | BindingFlags.Public))
            {
                if (!fields.TryGetValue(field.Name, out var it)) continue;
                known++;
                if (it != null) field.SetValue(made, To(it, field.FieldType));
            }
            // Something with none of its fields is something else.
            return known > 0 || fields.Count == 0 ? made : throw new FormatException();
        }

        private static double Number(object value) => value is double number ? number : throw new FormatException();

        // ---- what is known of the shape of a message

        public static Dictionary<string, object> Object(object value) => value as Dictionary<string, object> ?? new Dictionary<string, object>();
        public static object At(this Dictionary<string, object> all, string key) => all.TryGetValue(key, out var it) ? it : null;
        public static object At(this Ordered<object> all, string key) => all.TryGetValue(key, out var it) ? it : null;
        public static bool Same(object a, object b) => Sorted(a) == Sorted(b);

        /// <summary>The same text for the same value, in whatever order its fields came.</summary>
        public static string Sorted(object value)
        {
            object Sort(object it)
            {
                if (it is List<object> list) return list.ConvertAll(Sort);
                if (!(it is Dictionary<string, object> all)) return it;
                var keys = new List<string>(all.Keys);
                keys.Sort(string.CompareOrdinal);
                var sorted = new Dictionary<string, object>();
                foreach (var key in keys) sorted[key] = Sort(all[key]);
                return sorted;
            }
            return Write(Sort(value));
        }
    }

    /// <summary>
    /// By name, in the order in which they came. A Dictionary puts what is new where something was taken out, and then two
    /// phones would go through the same room in different orders.
    /// </summary>
    internal sealed class Ordered<T>
    {
        private readonly Dictionary<string, T> all = new Dictionary<string, T>();
        private readonly List<string> keys = new List<string>();

        /// <summary>A list of its own, so that it can be changed meanwhile.</summary>
        public List<string> Keys => new List<string>(keys);
        public List<T> Values => keys.ConvertAll(key => all[key]);
        public bool ContainsKey(string key) => all.ContainsKey(key);
        public bool TryGetValue(string key, out T it) => all.TryGetValue(key, out it);

        public T this[string key]
        {
            get => all[key];
            set
            {
                if (!all.ContainsKey(key)) keys.Add(key);
                all[key] = value;
            }
        }

        public void Remove(string key)
        {
            if (all.Remove(key)) keys.Remove(key);
        }
    }
}
