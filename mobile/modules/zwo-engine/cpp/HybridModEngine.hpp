#pragma once

#include <memory>
#include <mutex>

#include "HybridModEngineSpec.hpp"

namespace zwo {
class Engine;
}

namespace margelo::nitro::zwoengine {

/** The engine of a mod (mod-engine.hpp), as JavaScript sees it: specs/ModEngine.nitro.ts. */
class HybridModEngine : public HybridModEngineSpec {
public:
  HybridModEngine();
  ~HybridModEngine() override;

  void start(const std::string &runtime, const std::string &name, const std::string &script, const std::function<void(const std::string &)> &say,
             const std::function<void(const std::string &)> &failed, const std::function<void(EngineEnd, const std::string &)> &ended) override;
  void tell(const std::string &text) override;
  std::shared_ptr<Promise<std::shared_ptr<ArrayBuffer>>> frame(double view, double time) override;
  void stop() override;
  double getHeld() override;
  double getBusy() override;
  size_t getExternalMemorySize() noexcept override;

private:
  std::shared_ptr<zwo::Engine> engine();
  std::mutex lock_;
  std::shared_ptr<zwo::Engine> engine_;
};

} // namespace margelo::nitro::zwoengine
