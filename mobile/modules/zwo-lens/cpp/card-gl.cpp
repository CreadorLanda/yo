#include "card.hpp"

#include <EGL/egl.h>

#include "include/core/SkColorSpace.h"
#include "include/core/SkSamplingOptions.h"
#include "include/core/SkTileMode.h"
#include "include/gpu/ganesh/GrBackendSurface.h"
#include "include/gpu/ganesh/GrContextOptions.h"
#include "include/gpu/ganesh/SkImageGanesh.h"
#include "include/gpu/ganesh/SkSurfaceGanesh.h"
#include "include/gpu/ganesh/gl/GrGLAssembleInterface.h"
#include "include/gpu/ganesh/gl/GrGLBackendSurface.h"
#include "include/gpu/ganesh/gl/GrGLDirectContext.h"
#include "include/gpu/ganesh/gl/GrGLInterface.h"

namespace zwo::lens {
namespace {

// From gl2ext.h, which is not the same file on every system.
constexpr GrGLenum kTexture2D = 0x0DE1;
constexpr GrGLenum kTextureExternal = 0x8D65;
constexpr GrGLenum kRGBA8 = 0x8058;

class GLCard final : public Card {
public:
  using Card::Card;

private:
  sk_sp<SkShader> lookAt(const Frame &frame) override {
    // Whatever the texture has, it is looked at from 0 to 1: any size will do.
    const int width = frame.ownWidth > 0 ? frame.ownWidth : frame.width;
    const int height = frame.ownHeight > 0 ? frame.ownHeight : frame.height;
    GrGLTextureInfo info;
    info.fTarget = frame.external ? kTextureExternal : kTexture2D;
    info.fID = frame.texture;
    info.fFormat = kRGBA8;
    const auto texture = GrBackendTextures::MakeGL(width, height, skgpu::Mipmapped::kNo, info);
    const auto image = SkImages::BorrowTextureFrom(context(), texture, kTopLeft_GrSurfaceOrigin, kRGBA_8888_SkColorType, kOpaque_SkAlphaType, SkColorSpace::MakeSRGB());
    if (!image) return nullptr;
    const auto place = placed(frame.place, static_cast<float>(width), static_cast<float>(height), frame);
    return image->makeShader(SkTileMode::kClamp, SkTileMode::kClamp, SkSamplingOptions(SkFilterMode::kLinear), &place);
  }

  sk_sp<SkSurface> surfaceOf(const Target &target) override {
    GrGLFramebufferInfo info;
    info.fFBOID = target.framebuffer;
    info.fFormat = kRGBA8;
    const auto room = GrBackendRenderTargets::MakeGL(target.width, target.height, 0, 0, info);
    const SkSurfaceProps props(0, kUnknown_SkPixelGeometry);
    return SkSurfaces::WrapBackendRenderTarget(context(), room, target.fromBelow ? kBottomLeft_GrSurfaceOrigin : kTopLeft_GrSurfaceOrigin, kRGBA_8888_SkColorType, SkColorSpace::MakeSRGB(), &props);
  }

  void again() override { context()->resetContext(); }
};

} // namespace

std::unique_ptr<Engine> engineOnGL() {
  auto interface = GrGLMakeNativeInterface();
  // A computer has none of its own for a card without a screen.
  if (!interface) interface = GrGLMakeAssembledGLESInterface(nullptr, [](void *, const char name[]) { return reinterpret_cast<GrGLFuncPtr>(eglGetProcAddress(name)); });
  if (!interface) return nullptr;
  auto context = GrDirectContexts::MakeGL(std::move(interface), GrContextOptions());
  return context ? std::make_unique<GLCard>(std::move(context)) : nullptr;
}

} // namespace zwo::lens
