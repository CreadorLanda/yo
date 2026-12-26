using UnityEngine;
using Zwo;

/// <summary>
/// The smallest game with a room: everybody is a dot that goes where they touch. Put this on an empty object and press Play.
/// </summary>
public sealed class Dots : MonoBehaviour
{
    private Vector2 at = new Vector2(0.5f, 0.5f);
    private string news = "";

    private async void Start()
    {
        ZwoGames.OnRoomMessage += (from, data) => news = $"{from.Name}: {data.As<string>()}";
        var me = await ZwoGames.PlayerAsync();
        news = ZwoGames.Pt ? $"Olá, {me.Name}. Toca em qualquer lado." : $"Hello, {me.Name}. Touch anywhere.";
        var room = await ZwoGames.JoinRoomAsync();
        if (room != null) room.Send(ZwoGames.Pt ? "Cheguei" : "I am here");
    }

    private void Update()
    {
        // From 0 to 1, so that it is the same place on a small phone and on a large one.
        if (Input.GetMouseButton(0)) at = new Vector2(Input.mousePosition.x / Screen.width, 1 - Input.mousePosition.y / Screen.height);
        // In every frame is fine: only the last one travels.
        if (ZwoGames.Room != null) ZwoGames.Room.Me.Set("at", at);
    }

    private void OnGUI()
    {
        var size = 40 * ZwoGames.Point;
        if (ZwoGames.Room != null)
            foreach (var player in ZwoGames.Room.Players)
            {
                var where = player.Smooth("at", new Vector2(0.5f, 0.5f));
                GUI.color = player.Color;
                GUI.DrawTexture(new Rect(where.x * Screen.width - size / 2, where.y * Screen.height - size / 2, size, size), Texture2D.whiteTexture);
            }
        GUI.color = ZwoGames.Theme.Ink;
        GUI.Label(new Rect(size, ZwoGames.SafeArea.y + size, Screen.width - size * 2, size * 2), news, new GUIStyle { fontSize = Mathf.RoundToInt(17 * ZwoGames.Point * ZwoGames.Letters) });
    }
}
