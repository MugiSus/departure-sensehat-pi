/*
 * A–Z and space are derived from the Sense HAT Python library text assets.
 * https://github.com/astro-pi/python-sense-hat/tree/dc41bf7c1fedd9a00aaf563302e8b09d9e3591dd/sense_hat
 *
 * Copyright 2015- Raspberry Pi Foundation
 *
 * Redistribution and use in source and binary forms, with or without
 * modification, are permitted provided that the following conditions are met:
 *
 *     * Redistributions of source code must retain the above copyright
 *       notice, this list of conditions and the following disclaimer.
 *
 *     * Redistributions in binary form must reproduce the above copyright
 *       notice, this list of conditions and the following disclaimer in the
 *       documentation and/or other materials provided with the distribution.
 *
 *     * Neither the name of the copyright holder nor the
 *       names of its contributors may be used to endorse or promote products
 *       derived from this software without specific prior written permission.
 *
 * THIS SOFTWARE IS PROVIDED BY THE COPYRIGHT HOLDERS AND CONTRIBUTORS "AS IS"
 * AND ANY EXPRESS OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO, THE
 * IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR PURPOSE
 * ARE DISCLAIMED. IN NO EVENT SHALL THE COPYRIGHT HOLDER OR CONTRIBUTORS BE
 * LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL, SPECIAL, EXEMPLARY, OR
 * CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT LIMITED TO, PROCUREMENT OF
 * SUBSTITUTE GOODS OR SERVICES; LOSS OF USE, DATA, OR PROFITS; OR BUSINESS
 * INTERRUPTION) HOWEVER CAUSED AND ON ANY THEORY OF LIABILITY, WHETHER IN
 * CONTRACT, STRICT LIABILITY, OR TORT (INCLUDING NEGLIGENCE OR OTHERWISE)
 * ARISING IN ANY WAY OUT OF THE USE OF THIS SOFTWARE, EVEN IF ADVISED OF THE
 * POSSIBILITY OF SUCH DAMAGE.
 */

export const ANNOUNCEMENT_GLYPHS = {
  A: ['00000', '01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  B: ['00000', '11110', '10001', '10001', '11110', '10001', '10001', '11110'],
  C: ['00000', '01110', '10001', '10000', '10000', '10000', '10001', '01110'],
  D: ['00000', '11100', '10010', '10001', '10001', '10001', '10010', '11100'],
  E: ['00000', '11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  F: ['00000', '11111', '10000', '10000', '11110', '10000', '10000', '10000'],
  G: ['00000', '01110', '10001', '10000', '10111', '10001', '10001', '01111'],
  H: ['00000', '10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  I: ['000', '111', '010', '010', '010', '010', '010', '111'],
  J: ['00000', '00111', '00010', '00010', '00010', '00010', '10010', '01100'],
  K: ['00000', '10001', '10010', '10100', '11000', '10100', '10010', '10001'],
  L: ['00000', '10000', '10000', '10000', '10000', '10000', '10000', '11111'],
  M: ['00000', '10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  N: ['00000', '10001', '10001', '11001', '10101', '10011', '10001', '10001'],
  O: ['00000', '01110', '10001', '10001', '10001', '10001', '10001', '01110'],
  P: ['00000', '11110', '10001', '10001', '11110', '10000', '10000', '10000'],
  Q: ['00000', '01110', '10001', '10001', '10001', '10101', '10010', '01101'],
  R: ['00000', '11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  S: ['00000', '01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  T: ['00000', '11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  U: ['00000', '10001', '10001', '10001', '10001', '10001', '10001', '01110'],
  V: ['00000', '10001', '10001', '10001', '10001', '10001', '01010', '00100'],
  W: ['00000', '10001', '10001', '10001', '10101', '10101', '11011', '10001'],
  X: ['00000', '10001', '10001', '01010', '00100', '01010', '10001', '10001'],
  Y: ['00000', '10001', '10001', '01010', '00100', '00100', '00100', '00100'],
  Z: ['00000', '11111', '00001', '00010', '00100', '01000', '10000', '11111'],
  ' ': ['00000', '00000', '00000', '00000', '00000', '00000', '00000', '00000'],
  // The library font does not include route direction arrows.
  '↑': ['00000', '00100', '01110', '10101', '00100', '00100', '00100', '00100'],
  '↓': ['00000', '00100', '00100', '00100', '00100', '10101', '01110', '00100'],
};
