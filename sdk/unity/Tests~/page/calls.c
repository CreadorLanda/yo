// Calls Plugins/WebGL/zwo.jslib as the C# of the package does (Runtime/Line.cs), inside a program made by Emscripten.
#include <emscripten.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

extern int ZwoOpen(void);
extern char *ZwoHeard(void);
extern char *ZwoLook(void);
extern char *ZwoKept(void);
extern void ZwoAsk(int id, const char *what, const char *given);
extern int ZwoCan(const char *what);
extern int ZwoKeep(const char *key, const char *value);
extern void ZwoDrop(const char *key);
extern void ZwoRoom(const char *ops);
extern void ZwoLeave(void);
extern void ZwoHaptic(const char *kind);
extern void ZwoProgress(float done);
extern void ZwoPainted(void);
extern void ZwoExit(void);
extern float ZwoPixels(void);

EM_JS_DEPS(calls, "$UTF8ToString");
EM_JS(void, note, (const char *what, const char *text), { (window.noted = window.noted || []).push([UTF8ToString(what), UTF8ToString(text)]); });

static int frames = 0;

static void frame(void) {
  for (char *text; (text = ZwoHeard()) != 0; free(text)) note("heard", text);
  if (++frames == 2) ZwoPainted();
  if (frames == 3) ZwoAsk(1, "player", "null");
  if (frames == 4) ZwoAsk(2, "join", "null");
  if (frames % 4 == 0 && frames < 400) {
    char ops[80];
    snprintf(ops, sizeof ops, "[[\"mine\",\"at\",[%d,2.5]],[\"set\",\"ção\",\"✓ %d\"]]", frames, frames);
    ZwoRoom(ops);
  }
}

int main(void) {
  char number[80];
  if (!ZwoOpen()) return 1;
  char *look = ZwoLook();
  char *kept = ZwoKept();
  note("look", look);
  note("kept", kept);
  free(look);
  free(kept);
  snprintf(number, sizeof number, "can %d %d, keep %d, pixels %.2f", ZwoCan("rooms"), ZwoCan("share"), ZwoKeep("level", "{\"n\":4}"), ZwoPixels());
  note("said", number);
  ZwoKeep("gone", "1");
  ZwoDrop("gone");
  ZwoHaptic("firm");
  ZwoProgress(0.5f);
  emscripten_set_main_loop(frame, 0, 0);
  return 0;
}
