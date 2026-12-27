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

  func update() {
    if bar.items?.count != items.count {
      bar.items = items.enumerated().map { index, _ in UITabBarItem(title: nil, image: nil, tag: index) }
    }
    for (item, now) in zip(bar.items ?? [], items) {
      let title = now.title.isEmpty ? nil : now.title
      if item.title != title { item.title = title }
      if item.accessibilityLabel != now.name { item.accessibilityLabel = now.name }
      // Only what is another one is set: each of these lays the bar out again, also while a finger is on it.
      let image = picture(now.icon)
      if item.image !== image { item.image = image }
      let full = picture(now.full)
      if item.selectedImage !== full { item.selectedImage = full }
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
