import ExpoModulesCore
import UIKit

/// The system's bar at the bottom of this view, as tall as it wants to be. What it draws may go past the view, as the drop of
/// glass does when it swells under the finger, so nothing here clips.
final class ZwoTabBarView: ExpoView, UITabBarDelegate {
  let bar = UITabBar()
  let onPick = EventDispatcher()
  var items: [TabItemRecord] = []
  var selected = 0
  var badgeTint: UIColor = .systemRed

  private var pictures: [String: UIImage] = [:]

  required init(appContext: AppContext? = nil) {
    super.init(appContext: appContext)
    backgroundColor = .clear
    clipsToBounds = false
    bar.delegate = self
    addSubview(bar)
  }

  /// What the bar was last built with. The system lays the icons and the names out when it is given them: given in parts, or
  /// before the bar has its size, the names of all but the chosen one stay too low until something is touched.
  private var built: [String] = []
  private var builtFor: CGSize = .zero

  func update() {
    guard bar.bounds.width > 0 else { return }
    let wanted = items.flatMap { [$0.name, $0.title, $0.icon, $0.full] }
    if built != wanted || builtFor != bar.bounds.size {
      built = wanted
      builtFor = bar.bounds.size
      let all = items.enumerated().map { index, now in
        let item = UITabBarItem(title: now.title.isEmpty ? nil : now.title, image: picture(now.icon), selectedImage: picture(now.full))
        item.tag = index
        item.accessibilityLabel = now.name
        return item
      }
      bar.setItems(all, animated: false)
    }
    // Only what is another one is set: each of these lays the bar out again, also while a finger is on it.
    for (item, now) in zip(bar.items ?? [], items) {
      if item.badgeValue != now.badge { item.badgeValue = now.badge }
      if item.badgeColor != badgeTint { item.badgeColor = badgeTint }
    }
    guard let all = bar.items, all.indices.contains(selected) else { return }
    if bar.selectedItem !== all[selected] { bar.selectedItem = all[selected] }
  }

  private func picture(_ address: String) -> UIImage? {
    if let known = pictures[address] { return known }
    guard let url = URL(string: address), url.isFileURL, let data = try? Data(contentsOf: url) else { return nil }
    let image = UIImage(data: data, scale: UIScreen.main.scale)?.withRenderingMode(.alwaysTemplate)
    pictures[address] = image
    return image
  }

  override func layoutSubviews() {
    super.layoutSubviews()
    let tall = bar.sizeThatFits(bounds.size).height
    let frame = CGRect(x: 0, y: bounds.height - tall, width: bounds.width, height: tall)
    if bar.frame != frame { bar.frame = frame }
    update()
  }

  override func safeAreaInsetsDidChange() {
    super.safeAreaInsetsDidChange()
    setNeedsLayout()
  }

  /// What is above and beside the bar belongs to the page under it.
  override func hitTest(_ point: CGPoint, with event: UIEvent?) -> UIView? {
    let hit = super.hitTest(point, with: event)
    return hit === self ? nil : hit
  }

  func tabBar(_ tabBar: UITabBar, didSelect item: UITabBarItem) {
    guard let index = tabBar.items?.firstIndex(where: { $0 === item }) else { return }
    onPick(["index": index])
  }
}
