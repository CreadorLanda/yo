package expo.modules.sharedfiles

import android.content.ContentResolver
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.provider.OpenableColumns
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File
import java.util.UUID

/**
 * What another app shares with this one ("Send to… › ZwoSocial").
 *
 * The system hands over addresses that only this process may read, and only for
 * a while. They are copied into the app's cache at once, and JavaScript gets
 * ordinary files.
 */
class SharedFilesModule : Module() {
  @Volatile private var waiting: Intent? = null

  override fun definition() = ModuleDefinition {
    Name("SharedFiles")

    Events("onShared")

    // The app was already open.
    OnNewIntent { intent ->
      if (isShare(intent)) {
        waiting = intent
        sendEvent("onShared")
      }
    }

    // Off the main thread: a video takes a while to copy.
    AsyncFunction("take") {
      val context = appContext.reactContext ?: return@AsyncFunction null
      val intent = next() ?: return@AsyncFunction null
      read(context, intent)
    }

    // What was shared and is no longer needed.
    AsyncFunction("clear") {
      appContext.reactContext?.let { folder(it).deleteRecursively() }
      Unit
    }
  }

  /** What is waiting, once: turning the phone must not share it all over again. */
  private fun next(): Intent? {
    waiting?.let {
      waiting = null
      return it
    }
    val activity = appContext.currentActivity ?: return null
    val started = activity.intent ?: return null
    // Opened again from the list of recent apps, with the intent it had then.
    val old = started.flags and Intent.FLAG_ACTIVITY_LAUNCHED_FROM_HISTORY != 0
    if (old || !isShare(started) || started.getBooleanExtra(TAKEN, false)) return null
    started.putExtra(TAKEN, true)
    return started
  }

  private fun isShare(intent: Intent) =
    intent.action == Intent.ACTION_SEND || intent.action == Intent.ACTION_SEND_MULTIPLE

  private fun read(context: Context, intent: Intent): Map<String, Any?> {
    val into = File(folder(context), UUID.randomUUID().toString())
    val files = streams(intent)
      .filter { mayRead(context, it) }
      .take(MAX_FILES)
      .mapIndexedNotNull { i, uri -> copy(context, uri, File(into, i.toString()), intent.type) }
    return mapOf(
      "files" to files,
      "text" to intent.getCharSequenceExtra(Intent.EXTRA_TEXT)?.toString(),
    )
  }

  private fun streams(intent: Intent): List<Uri> {
    if (intent.action == Intent.ACTION_SEND_MULTIPLE) {
      @Suppress("DEPRECATION")
      return if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
        intent.getParcelableArrayListExtra(Intent.EXTRA_STREAM, Uri::class.java)
      } else {
        intent.getParcelableArrayListExtra<Uri>(Intent.EXTRA_STREAM)
      }.orEmpty().filterNotNull()
    }
    @Suppress("DEPRECATION")
    val one = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
      intent.getParcelableExtra(Intent.EXTRA_STREAM, Uri::class.java)
    } else {
      intent.getParcelableExtra<Uri>(Intent.EXTRA_STREAM)
    }
    return listOfNotNull(one)
  }

  /**
   * Only what another app provides. A path, or an address of ours, could name a
   * private file of this app, and have it sent to somebody in the person's name.
   */
  private fun mayRead(context: Context, uri: Uri): Boolean {
    if (uri.scheme != ContentResolver.SCHEME_CONTENT) return false
    val owner = context.packageManager.resolveContentProvider(uri.authority ?: return false, 0)
    return owner?.packageName != context.packageName
  }

  private fun copy(context: Context, uri: Uri, into: File, said: String?): Map<String, Any?>? {
    return try {
      val resolver = context.contentResolver
      val type = resolver.getType(uri) ?: said?.takeUnless { it.endsWith("/*") }
      val name = nameOf(resolver, uri)
      into.mkdirs()
      // The name comes from the other app: it stays a name, and not a way out of the folder.
      val file = File(into, name.replace(Regex("[/\\\\\\u0000]"), "_").takeLast(120).trimStart('.').ifEmpty { "file" })
      resolver.openInputStream(uri)?.use { from -> file.outputStream().use { from.copyTo(it) } } ?: return null
      mapOf(
        "uri" to Uri.fromFile(file).toString(),
        "name" to name,
        "mimeType" to type,
        "size" to file.length().toDouble(),
      )
    } catch (e: Exception) {
      into.deleteRecursively()
      null
    }
  }

  private fun nameOf(resolver: ContentResolver, uri: Uri): String {
    val said = try {
      resolver.query(uri, arrayOf(OpenableColumns.DISPLAY_NAME), null, null, null)?.use {
        if (it.moveToFirst()) it.getString(0) else null
      }
    } catch (e: Exception) {
      null
    }
    return said?.takeIf { it.isNotBlank() } ?: uri.lastPathSegment?.substringAfterLast('/') ?: "file"
  }

  private fun folder(context: Context) = File(context.cacheDir, "shared-in")

  private companion object {
    const val TAKEN = "app.zwosocial.shared.TAKEN"
    /** A WhatsApp conversation may come as its text and each of its photos. */
    const val MAX_FILES = 2000
  }
}
