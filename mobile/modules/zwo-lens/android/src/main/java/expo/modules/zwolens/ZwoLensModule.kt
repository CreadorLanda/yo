package expo.modules.zwolens

import android.net.Uri
import android.util.Log
import com.margelo.nitro.zwolens.ZwoLensOnLoad
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.CodedException
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.records.Field
import expo.modules.kotlin.records.Record
import java.io.File
import java.util.UUID
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.Executors

internal class DressOf : Record {
  @Field val program: String = ""
  @Field val pictures: List<String> = emptyList()
  @Field val controls: List<Double> = emptyList()
  @Field val seed: Double = 0.0

  fun dress() = Dress(program, pictures.map(LensView::pathOf).toTypedArray(), controls.map(Double::toFloat).toFloatArray(), seed.toFloat())
}

internal class ExportAsked : Record {
  @Field val uri: String = ""
  @Field val dress: DressOf = DressOf()
  @Field val startMs: Double = 0.0
  @Field val endMs: Double = 0.0
  @Field val short: Int = Stage.SENT_SHORT
  @Field val bitRate: Int = 2_500_000
  @Field val muted: Boolean = false
}

private class LensException(message: String, cause: Throwable? = null, code: String = "ERR_LENS") : CodedException(code, message, cause)

/** What JavaScript asks of the filters, other than what is worn (specs/Lens.nitro.ts). `index.ts` says what each one is for. */
class ZwoLensModule : Module() {
  private val context get() = requireNotNull(appContext.reactContext)
  /** Each of these waits for a card or for an encoder, and one must not hold up another. */
  private val work = Executors.newCachedThreadPool()
  private val exports = ConcurrentHashMap<String, Export>()

  override fun definition() = ModuleDefinition {
    Name("ZwoLens")
    Events("progress", "ended")

    // JavaScript asks for the output of the camera by its name, and nothing answers until our library is there.
    // Without it there are no filters on what moves, and there is still an app.
    OnCreate { runCatching { ZwoLensOnLoad.initializeNative() }.onFailure { Log.e(TAG, "no library", it) } }
    OnActivityEntersBackground { Stage.leave() }

    AsyncFunction("tryOut") { promise: Promise ->
      answer(promise) { trial().run().let { mapOf("wrong" to it.wrong, "weak" to it.weak) } }
    }

    AsyncFunction("startRecording") { lens: String, bitRate: Int, sound: Boolean, promise: Promise ->
      answer(promise) {
        try {
          stageOf(lens).startRecording(newFile("mp4").path, bitRate, sound) { why, written ->
            sendEvent("ended", mapOf("lens" to lens, "why" to why, "film" to written?.let(::of)))
          }
        } catch (e: CannotFilm) {
          if (e.ever) trial().cannotFilm()
          throw LensException(e.message!!, e, "ERR_LENS_FILM")
        } catch (e: NoRoom) {
          throw LensException(e.message!!, e, "ERR_LENS_ROOM")
        }
      }
    }

    AsyncFunction("stopRecording") { lens: String, promise: Promise ->
      answer(promise) { of(stageOf(lens).stopRecording()) }
    }

    AsyncFunction("still") { lens: String, width: Int, height: Int, promise: Promise ->
      answer(promise) {
        val file = newFile("jpg")
        if (stageOf(lens).still(file.path, Size(width.coerceIn(16, 1024), height.coerceIn(16, 1024)))) uriOf(file) else null
      }
    }

    AsyncFunction("exportVideo") { id: String, asked: ExportAsked, promise: Promise ->
      answer(promise) {
        var last = 0f
        val of = ExportOf(
          Uri.parse(asked.uri), newFile("mp4").path, asked.dress.dress(), asked.startMs.toLong(), asked.endMs.toLong(),
          asked.short, Stage.FRAMES, asked.bitRate, !asked.muted,
        )
        val export = Export(context, of) {
          if (it - last >= 0.01f) {
            last = it
            sendEvent("progress", mapOf("id" to id, "at" to it))
          }
        }
        exports[id] = export
        try {
          of(export.run())
        } finally {
          exports.remove(id)
        }
      }
    }

    Function("stopExport") { id: String -> exports[id]?.stopped = true }

    AsyncFunction("bakePhoto") { uri: String, dress: DressOf, quality: Int, promise: Promise ->
      answer(promise) {
        val file = newFile("jpg")
        val size = bake(LensView.pathOf(uri), dress.dress(), file.path, quality) ?: throw LensException("the photo does not open")
        mapOf("uri" to uriOf(file), "width" to size.width, "height" to size.height)
      }
    }

    Function("beginLive") { lens: String ->
      Heat.listen(context, lens)
      Live.begin(lens)
    }
    Function("endLive") { lens: String ->
      Heat.forget(lens)
      Live.end(lens)
    }

    OnDestroy { exports.values.forEach { it.stopped = true } }

    View(LensView::class) {
      Name("LensView")
      Events("onFirstFrame", "onFailed", "onTime")
      Prop("lens") { view: LensView, v: String -> view.lens = v }
      Prop("photo") { view: LensView, v: String? -> view.photo = v }
      Prop("video") { view: LensView, v: String? -> view.video = v }
      Prop("startMs") { view: LensView, v: Double? -> view.start = v?.toInt() ?: 0 }
      Prop("endMs") { view: LensView, v: Double? -> view.end = v?.toInt() ?: 0 }
      Prop("playing") { view: LensView, v: Boolean? -> view.playing = v ?: true }
      Prop("muted") { view: LensView, v: Boolean? -> view.muted = v ?: false }
      Prop("whole") { view: LensView, v: Boolean? -> view.whole = v ?: false }
      Prop("timed") { view: LensView, v: Boolean? -> view.timed = v ?: false }
      OnViewDidUpdateProps { view: LensView -> view.changed() }
      OnViewDestroys { view: LensView -> view.gone() }
    }
  }

  private fun answer(promise: Promise, what: () -> Any?) {
    work.execute {
      try {
        promise.resolve(what().takeIf { it != Unit })
      } catch (e: CodedException) {
        promise.reject(e)
      } catch (e: Throwable) {
        promise.reject(LensException(e.message ?: e.javaClass.simpleName, e))
      }
    }
  }

  private fun trial() = Trial(context, context.packageManager.getPackageInfo(context.packageName, 0).let { "${it.versionName} ${it.lastUpdateTime}" })
  private fun stageOf(lens: String) = Stage.known(lens) ?: throw LensException("nothing is seen through this lens")

  private fun newFile(kind: String) = File(File(context.cacheDir, "lens").apply { mkdirs() }, "${UUID.randomUUID()}.$kind")
  private fun uriOf(file: File) = Uri.fromFile(file).toString()

  private fun of(w: Written) = mapOf("uri" to uriOf(File(w.path)), "durationMs" to w.durationMs, "width" to w.size.width, "height" to w.size.height, "silent" to w.silent)
}
