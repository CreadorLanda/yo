#pragma once

#include <array>
#include <cstdint>
#include <memory>
#include <string>
#include <vector>

/**
 * What draws filters, for whoever has a card to draw with: the camera, a video,
 * a live, a photo. There is no word of Skia here, on purpose. On Android this is
 * the only door between our library and the one of React Native Skia, where the
 * drawing is compiled so that the app carries Skia once (android/skia.cmake).
 *
 * An engine belongs to one thread, and to the context of the card that was there
 * when it was made.
 */
#if defined(__GNUC__)
#define ZWO_LENS_DOOR __attribute__((visibility("default")))
#else
#define ZWO_LENS_DOOR
#endif

namespace zwo::lens {

/** A program (data/lens/program.ts) and where its pictures are on the disk. */
struct Recipe {
  std::string program;
  std::vector<std::string> pictures;
};

/** How the light of a frame is written: as screens have it, or in one of the two ways of a brighter video. */
enum class Light { screen, hlg, pq };

struct Frame {
  /** As it is seen, turned the right way up. The recipe measures in these points. */
  int width = 0;
  int height = 0;
  /** From a place of the frame as it is seen to one of the picture the card has, both from 0 to 1 and from the top left. By rows. */
  std::array<float, 9> place{1, 0, 0, 0, 1, 0, 0, 0, 1};
  /** How many points the picture of the card has, to know how much smaller it is drawn. */
  int ownWidth = 0;
  int ownHeight = 0;
  Light light = Light::screen;

  /** OpenGL: the texture a camera, a decoder or a call writes on. */
  uint32_t texture = 0;
  bool external = true;

  /** Metal: the planes of a pixel buffer of 8 bits, as id<MTLTexture>. One of colours, or one of light and one of colour. */
  std::array<void *, 2> planes{nullptr, nullptr};
  /** The light goes from 16 to 235, and not from 0 to 255. */
  bool narrow = false;
  /** Of the two planes: 601, 709 or 2020. */
  int matrix = 709;
};

/** What is worn, and what the finger does. */
struct Wear {
  /** On the frame, and on the one that is coming in from a side. Null: the picture as it is. */
  std::array<std::shared_ptr<const Recipe>, 2> recipes;
  std::array<std::vector<float>, 2> controls;
  /**
   * How far the one that is coming in has come: from 0 to 1 it comes from the
   * left, and from 0 to -1 from the right.
   */
  float split = 0;
  float touchX = -1;
  float touchY = -1;
  float time = 0;
  float seed = 0;
};

struct Target {
  int width = 0;
  int height = 0;
  /** OpenGL: 0 is the surface that is current. */
  uint32_t framebuffer = 0;
  /** Its first row is the lowest one, as in a window. */
  bool fromBelow = false;
  /** Metal: id<MTLTexture>, of 8 bits in the order blue, green, red. */
  void *texture = nullptr;
  /** All of the frame, with black around it, or all of the target covered. */
  bool whole = false;
  bool mirrored = false;
  /** A quarter turn to the right, for an encoder that only takes what lies down. */
  bool turned = false;
  /** Nothing goes on until the card is done, since somebody who knows nothing of the card looks at it next. */
  bool wait = false;
};

class Engine {
public:
  virtual ~Engine() = default;

  /**
   * Makes ready what is worn, if it changed. What cannot be drawn is not put on,
   * and `said` has why, once. Returns false for as long as it is so.
   */
  virtual bool dress(const Wear &wear, std::string &said) = 0;

  /** Compiles something that may be worn next, and shows the card what it will have to do. */
  virtual void prepare(const Recipe &recipe) = 0;

  /** Draws a frame with what is worn. It stays here until the next one, to be put wherever it is wanted. */
  virtual bool paint(const Frame &frame, const Wear &wear) = 0;

  /** The frame as it came, straight onto a surface: nothing is worn, and nothing is drawn on the way. Its size is the one it has. */
  virtual bool pass(const Frame &frame, const Target &target) = 0;

  /** The last frame that was painted, on a surface of the card. */
  virtual bool put(const Target &target) = 0;

  /** The same, taken back to the memory of the phone: four bytes for each point, red first. */
  virtual bool take(int width, int height, std::vector<uint8_t> &into) = 0;

  /**
   * Holds a photo, to be painted as a frame is. `most`: of its longer side. The
   * size it has then, or an empty one when it cannot be opened.
   */
  virtual std::array<int, 2> hold(const std::string &path, int most) = 0;
  virtual bool paintHeld(int width, int height, const Wear &wear) = 0;

  /** The photo that is held, whole and with what is worn, written to a file. A strip at a time, or a large one would keep the card for seconds. */
  virtual bool save(const std::string &path, int quality, const Wear &wear) = 0;

  /** In milliseconds, how long the card took with a frame since this was last asked. Below 0 when it does not know yet. */
  virtual float took() = 0;

  /** Whether something that is worn changes by itself. */
  virtual bool moves() const = 0;

  /** The card is gone, with all that was on it: nothing more is asked of it. */
  virtual void lost() = 0;
};

/** With the context of OpenGL that is current on this thread. Null when there is none that will do. */
ZWO_LENS_DOOR std::unique_ptr<Engine> engineOnGL();

/** `device` and `queue`: id<MTLDevice> and id<MTLCommandQueue>. */
ZWO_LENS_DOOR std::unique_ptr<Engine> engineOnMetal(void *device, void *queue);

} // namespace zwo::lens
