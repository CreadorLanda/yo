using UnityEngine;

/// <summary>Notes that are made here, with no sound files.</summary>
public sealed class Sounds : MonoBehaviour
{
    /// <summary>Of a scale where everything sounds well together.</summary>
    private static readonly float[] Scale = { 1, 1.125f, 1.25f, 1.5f, 1.6875f };
    private readonly AudioSource[] voices = new AudioSource[6];
    private int next;

    private void Awake()
    {
        const int rate = 22050;
        var wave = new float[rate / 2];
        for (var i = 0; i < wave.Length; i++)
        {
            var t = i / (float)rate;
            wave[i] = (Mathf.Sin(t * 1646) + Mathf.Sin(t * 3292) * 0.3f) * Mathf.Exp(-t * 9) * Mathf.Min(1, t * 400) * 0.4f;
        }
        var pluck = AudioClip.Create("pluck", wave.Length, 1, rate, false);
        pluck.SetData(wave, 0);
        for (var i = 0; i < voices.Length; i++)
        {
            voices[i] = gameObject.AddComponent<AudioSource>();
            voices[i].clip = pluck;
            voices[i].playOnAwake = false;
        }
    }

    /// <param name="step">Of the scale, from 0 up, or below 0 for low ones.</param>
    public void Note(int step, float loud = 1)
    {
        var voice = voices[next++ % voices.Length];
        var octave = Mathf.FloorToInt(step / 5f);
        voice.pitch = Scale[step - octave * 5] * Mathf.Pow(2, octave);
        voice.volume = loud;
        voice.Play();
    }
}
