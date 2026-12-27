#pragma once

#include <memory>
#include <string>
#include <vector>

#include "HybridLensSpec.hpp"

namespace zwo::lens {
class Worn;
}

namespace margelo::nitro::zwolens {

/** What is worn (worn.hpp), as JavaScript sees it: specs/Lens.nitro.ts. */
class HybridLens : public HybridLensSpec {
public:
  HybridLens();
  ~HybridLens() override;

  std::string getKey() override;
  double getSplit() override;
  void setSplit(double split) override;
  bool getBare() override;
  void setBare(bool bare) override;
  double getSeed() override;
  void setSeed(double seed) override;

  void wear(const std::string &program, const std::vector<std::string> &pictures, const std::vector<double> &controls) override;
  void bring(const std::string &program, const std::vector<std::string> &pictures, const std::vector<double> &controls) override;
  void settle() override;
  void prepare(const std::string &program, const std::vector<std::string> &pictures) override;
  void turn(const std::vector<double> &controls) override;
  void touch(double x, double y) override;
  void hear(const std::function<void(const std::string &, const std::string &)> &heard) override;

private:
  const std::string key_;
  const std::shared_ptr<zwo::lens::Worn> worn_;
};

} // namespace margelo::nitro::zwolens
