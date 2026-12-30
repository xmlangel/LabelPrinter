import assert from 'node:assert/strict'
import { test } from 'node:test'
import { matches } from '../src/main/usb-win.js'

test('윈도우 장치 경로에서 PT-P700 을 찾는다', () => {
  const path = '\\\\?\\USB#VID_04F9&PID_2061#000A1B234567#{28d78fad-5a12-11d1-ae5b-0000f803a8c2}'
  assert.ok(matches(path, 0x2061)); assert.ok(!matches(path, 0x2064))
})
