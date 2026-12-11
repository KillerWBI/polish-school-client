import { describe, it, expect, beforeEach } from 'vitest'
import { captureSignupSource, getSignupSource } from './signupSource.js'

const loc = (search = '') => ({ search, hostname: 'peravenor.com' })

describe('источник регистрации', () => {
  beforeEach(() => localStorage.clear())

  it('метка ?ref= записывается и приводится к безопасному виду', () => {
    captureSignupSource(loc('?ref=FB-Korepetycje<x>'), '')
    expect(getSignupSource()).toBe('fb-korepetycjex')
  })

  it('utm_source — запасной вариант метки', () => {
    captureSignupSource(loc('?utm_source=tg_ua'), '')
    expect(getSignupSource()).toBe('tg_ua')
  })

  it('реферер пишется без www/m/l и только если источника ещё нет', () => {
    captureSignupSource(loc(), 'https://l.facebook.com/l.php?u=x')
    expect(getSignupSource()).toBe('facebook.com')
    captureSignupSource(loc(), 'https://www.google.com/')
    expect(getSignupSource()).toBe('facebook.com')
  })

  it('новая метка перекрывает реферер, свой сайт и прямой заход не пишутся', () => {
    captureSignupSource(loc(), 'https://peravenor.com/plans')
    captureSignupSource(loc(), '')
    expect(getSignupSource()).toBeUndefined()
    captureSignupSource(loc(), 'https://google.com/')
    captureSignupSource(loc('?ref=reddit'), '')
    expect(getSignupSource()).toBe('reddit')
  })
})
