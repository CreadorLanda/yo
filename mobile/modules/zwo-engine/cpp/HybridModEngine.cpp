#include "HybridModEngine.hpp"

#include "mod-engine.hpp"

namespace margelo::nitro::zwoengine {
namespace {

EngineEnd name_of(zwo::End why) {
  switch (why) {
  case zwo::End::Time:
    return EngineEnd::TIME;
  case zwo::End::Depth:
    return EngineEnd::DEPTH;
  case zwo::End::Load:
    return EngineEnd::LOAD;
  case zwo::End::Broken:
    return EngineEnd::BROKEN;
  case zwo::End::Stopped:
    break;
  }
  return EngineEnd::STOPPED;
}

} // namespace

HybridModEngine::HybridModEngine() : HybridObject(TAG) {}
HybridModEngine::~HybridModEngine() = default;

std::shared_ptr<zwo::Engine> HybridModEngine::engine() {
  std::lock_guard<std::mutex> hold(lock_);
  return engine_;
}

// The functions of JavaScript may be called from any thread: they are run on its own, later and in order.
void HybridModEngine::start(const std::string &runtime, const std::string &name, const std::string &script,
                            const std::function<void(const std::string &)> &say, const std::function<void(const std::string &)> &failed,
                            const std::function<void(EngineEnd, const std::string &)> &ended) {
  std::lock_guard<std::mutex> hold(lock_);
  if (engine_) throw std::runtime_error("An engine is started once.");
  engine_ = std::make_shared<zwo::Engine>(zwo::Ears{
      [say](std::string text) { say(text); },
      [failed](std::string text) { failed(text); },
      [ended](zwo::End why, std::string detail) { ended(name_of(why), detail); },
  });
  engine_->load(runtime, name, script);
}

void HybridModEngine::tell(const std::string &text) {
  if (auto e = engine()) e->tell(text);
}

std::shared_ptr<Promise<std::shared_ptr<ArrayBuffer>>> HybridModEngine::frame(double view, double time) {
  auto promise = Promise<std::shared_ptr<ArrayBuffer>>::create();
  auto e = engine();
  if (!e) promise->resolve(ArrayBuffer::allocate(0));
  else e->frame(static_cast<uint32_t>(view), time, [promise](std::vector<uint8_t> bytes) { promise->resolve(ArrayBuffer::move(std::move(bytes))); });
  return promise;
}

void HybridModEngine::stop() {
  if (auto e = engine()) e->stop();
}

double HybridModEngine::getHeld() {
  auto e = engine();
  return e ? static_cast<double>(e->memory()) : 0;
}
double HybridModEngine::getBusy() {
  auto e = engine();
  return e ? e->busy() : 0;
}
size_t HybridModEngine::getExternalMemorySize() noexcept {
  auto e = engine();
  return e ? e->memory() : 0;
}

} // namespace margelo::nitro::zwoengine
