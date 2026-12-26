#pragma once

#include <GLES3/gl3.h>

namespace zwo::lens {

/**
 * Leaves the context that is current as somebody expects who draws with it next
 * and knows nothing of us. WebRTC turns the frames of a call into what some
 * encoders take in this very context, with corners that are in memory: with a
 * buffer of ours still bound, where they are is taken for a place in that buffer,
 * and the card reads memory that is not its own. We ask for nothing of the kind:
 * whatever is found here, Skia is told that it may have changed (`Card::again`).
 */
inline void restGL() {
  // First the arrays: which buffer the elements come from is kept with them.
  glBindVertexArray(0);
  for (GLuint at = 0; at < 8; at++) {
    glDisableVertexAttribArray(at);
    // Skia draws many times with one corner, and the next one would be given that corner for all of its own.
    glVertexAttribDivisor(at, 0);
  }
  for (const GLenum buffer : {GL_ARRAY_BUFFER, GL_ELEMENT_ARRAY_BUFFER, GL_PIXEL_PACK_BUFFER, GL_PIXEL_UNPACK_BUFFER}) glBindBuffer(buffer, 0);
  // How a texture is read is said by the texture again, and not by us for it.
  for (GLuint unit = 0; unit < 16; unit++) glBindSampler(unit, 0);
  glActiveTexture(GL_TEXTURE0);
  for (const GLenum what : {GL_BLEND, GL_CULL_FACE, GL_DEPTH_TEST, GL_SCISSOR_TEST, GL_STENCIL_TEST}) glDisable(what);
  glColorMask(GL_TRUE, GL_TRUE, GL_TRUE, GL_TRUE);
  for (const GLenum row : {GL_PACK_ROW_LENGTH, GL_UNPACK_ROW_LENGTH}) glPixelStorei(row, 0);
  for (const GLenum step : {GL_PACK_ALIGNMENT, GL_UNPACK_ALIGNMENT}) glPixelStorei(step, 4);
  glUseProgram(0);
  glBindFramebuffer(GL_FRAMEBUFFER, 0);
}

} // namespace zwo::lens
