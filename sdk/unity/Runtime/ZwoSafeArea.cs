using UnityEngine;

namespace Zwo
{
    /// <summary>
    /// Keeps what is inside away from the clock of the phone and from the strip of the app. Put it on an empty object that is a
    /// child of your canvas, and your buttons and words inside that.
    /// </summary>
    [RequireComponent(typeof(RectTransform)), AddComponentMenu("Zwo/Safe Area")]
    public sealed class ZwoSafeArea : MonoBehaviour
    {
        /// <summary>How far from the edges besides that, in points of the screen.</summary>
        [Range(0, 100)] public float margin = 16;

        private void OnEnable()
        {
            ZwoGames.OnSafeAreaChanged += Fit;
            Fit();
        }

        private void OnDisable() => ZwoGames.OnSafeAreaChanged -= Fit;

        private void Fit()
        {
            var free = ZwoGames.SafeArea;
            var more = margin * ZwoGames.Point;
            var it = (RectTransform)transform;
            it.anchorMin = new Vector2((free.xMin + more) / Screen.width, (free.yMin + more) / Screen.height);
            it.anchorMax = new Vector2((free.xMax - more) / Screen.width, (free.yMax - more) / Screen.height);
            it.offsetMin = it.offsetMax = Vector2.zero;
        }
    }
}
