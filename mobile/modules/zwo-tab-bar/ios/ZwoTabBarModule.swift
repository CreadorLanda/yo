import ExpoModulesCore

struct TabItemRecord: Record {
  @Field var name: String = ""
  @Field var title: String = ""
  @Field var icon: String = ""
  @Field var full: String = ""
  @Field var badge: String?
}

public class ZwoTabBarModule: Module {
  public func definition() -> ModuleDefinition {
    Name("ZwoTabBar")

    View(ZwoTabBarView.self) {
      Events("onPick")
      Prop("items") { (view: ZwoTabBarView, items: [TabItemRecord]) in
        view.items = items
      }
      Prop("selected") { (view: ZwoTabBarView, index: Int) in
        view.selected = index
      }
      // Another value brings `OnViewDidUpdateProps`, which puts the chosen one back.
      Prop("turn") { (_: ZwoTabBarView, _: Int) in }
      Prop("tint") { (view: ZwoTabBarView, color: UIColor) in
        view.bar.tintColor = color
      }
      Prop("badgeTint") { (view: ZwoTabBarView, color: UIColor) in
        view.badgeTint = color
      }
      Prop("dark") { (view: ZwoTabBarView, dark: Bool) in
        view.overrideUserInterfaceStyle = dark ? .dark : .light
      }
      OnViewDidUpdateProps { view in
        view.update()
      }
    }
  }
}
