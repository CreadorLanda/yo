package expo.modules.zwolens

import android.graphics.SurfaceTexture
import android.media.AudioManager
import android.system.ErrnoException
import android.system.Os
import android.system.OsConstants
import android.view.Surface
import androidx.test.ext.junit.runners.AndroidJUnit4
import androidx.test.platform.app.InstrumentationRegistry
import org.junit.After
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test
import org.junit.runner.RunWith
import java.io.File
import java.io.RandomAccessFile
import java.util.concurrent.CountDownLatch
import java.util.concurrent.LinkedBlockingQueue
import java.util.concurrent.TimeUnit

/** All the ways in which a video that is being filmed ends. In each of them somebody is told, and the microphone is let go of. */
@RunWith(AndroidJUnit4::class)
class FilmTest {
  private class Told(val why: String, val film: Written?)

  private val lens = "film-test-${System.nanoTime()}"
  private lateinit var stage: Stage
  private lateinit var surface: Surface
  private val told = LinkedBlockingQueue<Told>()
  private val filler = File(Known.context.cacheDir, "filler")

  @Before
  fun begin() {
    Drawer.patience = Known.SLOW
    InstrumentationRegistry.getInstrumentation().uiAutomation.grantRuntimePermission(Known.context.packageName, android.Manifest.permission.RECORD_AUDIO)
    stage = Stage.of(lens)
    surface = stage.take(Size(WIDTH, HEIGHT))!!
    stage.turned(surface, 90, false)
  }

  @After
  fun end() {
    filler.delete()
    GlThread.refusesEncoders = false
    Film.leastRoom = Film.LEAST_ROOM
    stage.end(surface)
    stage.letGo()
  }

  private fun film(name: String = "film.mp4") {
    Known.waitFor("something is seen") { runCatching { stage.startRecording(Known.file(name).path, 1_500_000, true) { why, film -> told.add(Told(why, film)) } }.isSuccess }
  }

  private val isHeard get() = (Known.context.getSystemService(AudioManager::class.java)).activeRecordingConfigurations.isNotEmpty()

  private fun assertSilence() = Known.waitFor("nobody has the microphone any more") { !isHeard }

  private fun assertIsAVideo(written: Written?, leastMs: Long) {
    assertNotNull("there is a file", written)
    val seen = Seen(written!!.path)
    assertTrue("it lasts: ${seen.durationMs}", seen.durationMs >= leastMs)
  }

  @Test
  fun theCameraClosesInTheMiddle() {
    Known.filming(surface) {
      film()
      Thread.sleep(2500)
    }
    stage.end(surface)
    val it = told.poll(40, TimeUnit.SECONDS)!!
    assertEquals(Film.LEFT, it.why)
    assertIsAVideo(it.film, 800)
    assertSilence()
    // Whoever touches the button just then is given the same one, and nobody is told twice.
    assertEquals(it.film!!.path, stage.stopRecording().path)
    assertNull(told.poll(1, TimeUnit.SECONDS))
  }

  @Test
  fun theAppLeaves() {
    Known.filming(surface) {
      film()
      Thread.sleep(2500)
      Stage.leave()
      val it = told.poll(40, TimeUnit.SECONDS)!!
      assertEquals(Film.LEFT, it.why)
      assertIsAVideo(it.film, 800)
      assertSilence()
      // And the next one is another.
      film("next.mp4")
      Thread.sleep(1500)
      assertTrue(stage.stopRecording().path.endsWith("next.mp4"))
    }
  }

  @Test
  fun somebodyElseTakesTheCamera() {
    Known.filming(surface) {
      film()
      Thread.sleep(2500)
    }
    // Nobody says so: there is only no picture any more.
    Drawer.patience = 1
    val it = told.poll(40, TimeUnit.SECONDS)!!
    assertEquals(Film.LEFT, it.why)
    assertIsAVideo(it.film, 800)
    assertSilence()
  }

  @Test
  fun theCardIsStuck() {
    val free = CountDownLatch(1)
    val stuck = CountDownLatch(1)
    val screen = SurfaceTexture(false).apply { setDefaultBufferSize(180, 320) }
    try {
      Known.filming(surface) {
        film()
        Thread.sleep(2000)
        // It is told on the thread that draws, which goes no further than this.
        stage.onFirst = {
          stuck.countDown()
          free.await(60, TimeUnit.SECONDS)
        }
        stage.showOn(screen, Size(180, 320))
        assertTrue(stuck.await(20, TimeUnit.SECONDS))
        assertIsAVideo(stage.stopRecording(), 500)
        assertSilence()
      }
    } finally {
      stage.onFirst = null
      free.countDown()
      stage.hide(screen)
    }
  }

  /** Fills the disk until only this much is left, or until it takes no more: some of what it says is free is not for an app. */
  private fun leave(bytes: Long) {
    RandomAccessFile(filler, "rw").use { file ->
      var step = 256L shl 20
      while (step >= 4096) {
        val more = minOf(step, Known.context.cacheDir.usableSpace - bytes)
        if (more <= 0) break
        try {
          Os.posix_fallocate(file.fd, file.length(), more)
          if (more < step) step /= 2
        } catch (e: ErrnoException) {
          if (e.errno != OsConstants.ENOSPC) throw e
          step /= 2
        }
      }
    }
  }

  @Test
  fun thePhoneGetsFull() {
    leave(Film.LEAST_ROOM)
    assertTrue(runCatching { Known.filming(surface) { Thread.sleep(500); stage.startRecording(Known.file("no.mp4").path, 1_000_000, false) } }.exceptionOrNull() is NoRoom)
    filler.delete()
    Known.filming(surface) {
      film()
      Thread.sleep(2500)
      leave(Film.LEAST_ROOM / 2)
      val it = told.poll(40, TimeUnit.SECONDS)!!
      assertEquals(Film.FULL, it.why)
      assertIsAVideo(it.film, 800)
      assertSilence()
    }
  }

  @Test
  fun andThenThereIsNoRoomAtAll() {
    Known.filming(surface) {
      film()
      Film.leastRoom = 0
      Thread.sleep(1000)
      leave(0)
      val it = told.poll(20, TimeUnit.SECONDS)
      // Either way somebody is told, and nothing is left that is taken for a video.
      if (it == null) assertTrue("whoever stops it hears that it is lost", runCatching { stage.stopRecording() }.isFailure)
      else assertNull(it.film)
      assertSilence()
      assertFalse(File(Known.context.cacheDir, "film.mp4").exists())
    }
  }

  @Test
  fun aCardWithNoWayToAnEncoder() {
    GlThread.refusesEncoders = true
    val thrown = Known.filming(surface) {
      Thread.sleep(1000)
      runCatching { stage.startRecording(Known.file("never.mp4").path, 1_000_000, true) }.exceptionOrNull()
    }
    assertTrue("$thrown", thrown is CannotFilm && thrown.ever)
    assertSilence()
    val trial = { Trial(Known.context, "cannot film") }
    trial().cannotFilm()
    assertEquals("it cannot film", trial().run().wrong)
    // And it is found out before anybody films.
    assertEquals("it cannot film", Trial(Known.context, "refuses ${System.nanoTime()}").run().wrong)
  }

  private companion object {
    const val WIDTH = 640
    const val HEIGHT = 360
  }
}
