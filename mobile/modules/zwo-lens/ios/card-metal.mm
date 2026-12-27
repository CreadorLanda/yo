#import <Metal/Metal.h>

#include "../cpp/card.hpp"

#include "include/core/SkColorSpace.h"
#include "include/core/SkSamplingOptions.h"
#include "include/core/SkTileMode.h"
#include "include/gpu/ganesh/GrBackendSurface.h"
#include "include/gpu/ganesh/GrContextOptions.h"
#include "include/gpu/ganesh/SkImageGanesh.h"
#include "include/gpu/ganesh/SkSurfaceGanesh.h"
#include "include/gpu/ganesh/mtl/GrMtlBackendContext.h"
#include "include/gpu/ganesh/mtl/GrMtlBackendSurface.h"
#include "include/gpu/ganesh/mtl/GrMtlDirectContext.h"
#include "include/gpu/ganesh/mtl/GrMtlTypes.h"

namespace zwo::lens {
namespace {

class MetalCard final : public Card {
public:
  using Card::Card;

private:
  /** One plane of a pixel buffer. Whoever gave the frame holds on to it until the card is done. */
  sk_sp<SkShader> plane(void *texture, SkColorType type, const Frame &frame) const {
    const id<MTLTexture> has = (__bridge id<MTLTexture>)texture;
    GrMtlTextureInfo info;
    info.fTexture.retain(texture);
    const int width = static_cast<int>(has.width);
    const int height = static_cast<int>(has.height);
    const auto back = GrBackendTextures::MakeMtl(width, height, skgpu::Mipmapped::kNo, info);
    const auto image = SkImages::BorrowTextureFrom(context(), back, kTopLeft_GrSurfaceOrigin, type, kOpaque_SkAlphaType, SkColorSpace::MakeSRGB());
    if (!image) return nullptr;
    const auto place = placed(frame.place, static_cast<float>(width), static_cast<float>(height), frame);
    return image->makeShader(SkTileMode::kClamp, SkTileMode::kClamp, SkSamplingOptions(SkFilterMode::kLinear), &place);
  }

  sk_sp<SkShader> lookAt(const Frame &frame) override {
    if (!frame.planes[1]) return plane(frame.planes[0], kBGRA_8888_SkColorType, frame);
    auto light = plane(frame.planes[0], kR8_unorm_SkColorType, frame);
    auto colour = plane(frame.planes[1], kR8G8_unorm_SkColorType, frame);
    return light && colour ? joined(std::move(light), std::move(colour), frame) : nullptr;
  }

  sk_sp<SkSurface> surfaceOf(const Target &target) override {
    GrMtlTextureInfo info;
    info.fTexture.retain(target.texture);
    const auto room = GrBackendRenderTargets::MakeMtl(target.width, target.height, info);
    const SkSurfaceProps props(0, kUnknown_SkPixelGeometry);
    return SkSurfaces::WrapBackendRenderTarget(context(), room, kTopLeft_GrSurfaceOrigin, kBGRA_8888_SkColorType, SkColorSpace::MakeSRGB(), &props);
  }

  /** Metal keeps nothing between one drawing and the next. */
  void again() override {}
};

} // namespace

std::unique_ptr<Engine> engineOnMetal(void *device, void *queue) {
  GrMtlBackendContext metal;
  metal.fDevice.retain(device);
  metal.fQueue.retain(queue);
  auto context = GrDirectContexts::MakeMetal(metal, GrContextOptions());
  return context ? std::make_unique<MetalCard>(std::move(context)) : nullptr;
}

} // namespace zwo::lens
