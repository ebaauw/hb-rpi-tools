// hb-rpi-tools/lib/RpiTool.js
// Copyright © 2019-2026 Erik Baauw.  All rights reserved.
//
// Homebridge RPi Tools.

import { toHexString, timeout } from 'hb-lib-tools'
import { CommandLineTool, CommandLineParser, UsageError, b, u } from 'hb-lib-tools/CommandLineTool'
import { JsonFormatter } from 'hb-lib-tools/JsonFormatter'
import { toHost, toInt, toString } from 'hb-lib-tools/OptionParser'

import { GpioClient } from '../lib/GpioClient.js'

import { createRequire } from 'node:module'
const require = createRequire(import.meta.url)
const defaultPackageJson = require('../package.json')
// import defaultPackageJson from '../package.json' with { type: 'json' }

const ds18b20 = GpioClient.ds18b20

const usage = {
  rpi: `${b('rpi')} [${b('-hDV')}] [${b('-H')} ${u('hostname')}[${b(':')}${u('port')}]]] [${b('-U')} ${u('user')}] [${b('-P')} ${u('password')}] [${b('-t')} ${u('timeout')}] ${u('command')} [${u('argument')} ...]`,
  info: `${b('info')} [${b('-hns')}]`,
  state: `${b('state')} [${b('-hns')}]`,
  test: `${b('test')} [${b('-hns')}]`,
  led: `${b('led')} [${b('-h')}] [${b('on')}|${b('off')}]`,
  eventlog: `${b('eventlog')} [${b('-h')}] [${u('gpio')}...]`,
  gpio: `${b('gpio')} [${b('-h')}] ${u('gpio')} [${b('high')}|${b('low')}]`,
  dht: `${b('dht')} [${b('-h')}] ${u('gpio')}`,
  ds18b20: `${b('ds18b20')} [${b('-h')}] [${u('id')}]`,
  ledchain: `${b('ledchain')} [${b('-h')}] [${b('-B')}|${b('-F')}|${b('-P')}] [${b('-c')} ${u('gpio')} ${b('-d')} ${u('gpio')} ${b('-n')} ${u('nLeds')}] [${b('-b')} ${u('brightness')}] [${u('mode')}]`,
  pwm: `${b('pwm')} [${b('-h')}] ${u('gpio')} [${u('dutyCycle')}]`,
  servo: `${b('servo')} [${b('-h')}] ${u('gpio')} [${u('pulseWidth')}]`
}

const description = {
  rpi: 'Command line interface to Raspberry Pi.',
  info: 'Get Raspberry Pi properties.',
  state: 'Get Raspberry Pi state.',
  test: 'Repeatedly get Raspberry Pi state.',
  led: 'Read/write power LED state.',
  eventlog: 'Monitor GPIO state changes.',
  gpio: 'Read/write GPIO state.',
  pwm: 'Read/write PWM duty cycle.',
  servo: 'Read/write servo pulse width.',
  dht: 'Read DHTxx temperature/humidity sensor.',
  ds18b20: 'Read DS18B20 temperature sensor.',
  ledchain: 'Control Blinkt! or P9813 LED chain.'
}

const help = {
  rpi: `${description.rpi}

Usage: ${usage.rpi}

Parameters:
  ${b('-h')}, ${b('--help')}
  Print this help and exit.

  ${b('-D')}, ${b('--debug')}
  Print debug messages on stderr.

  ${b('-V')}, ${b('--version')}
  Print version and exit.

  ${b('-H')} ${u('hostname')}[${b(':')}${u('port')}], ${b('--host=')}${u('hostname')}[${b(':')}${u('port')}]
  Connect to Raspberry Pi at ${u('hostname')}${b(':')}${u('port')}.
  Default is ${b('localhost:8889')}.  If only a hostname specified, port ${b('8889')} is used.
  Note that the port indicates which GPIO daemon to connect to:
  - Use ${b('8889')} for the ${b('rgpio')} daemon,
  - Use ${b('8888')} for the ${b('pigpio')} daemon.
  The hostname and port can also be set through the environment variables
  ${b('LG_ADDR')} (for ${b('rgpio')}) or ${b('PIGPIO_ADDR')} (for ${b('pigpio')}).

  ${b('-U')} ${u('user')}, ${b('--user=')}${u('user')}
  Login to the ${b('rgpio')} daemon under ${u('user')}.
  Default is ${b('homebridge-rpi')}.
  The user can also be set through the environment variable ${b('LG_USER')}.

  ${b('-P')} ${u('password')}, ${b('--password=')}${u('password')}
  Authenticate to the ${b('rgpio')} daemon with ${u('password')}.
  Default is ${b('')} (empty).
  The password can also be set through the environment variable ${b('LG_PASS')}.

  ${b('-t')} ${u('timeout')}, ${b('--timeout=')}${u('timeout')}
  Set the command timeout in seconds.
  Default is ${b('15')}.

Commands:
  ${usage.info}
  ${description.info}

  ${usage.state}
  ${description.state}

  ${usage.test}
  ${description.test}

  ${usage.led}
  ${description.led}

  ${usage.eventlog}
  ${description.eventlog}

  ${usage.gpio}
  ${description.gpio}

  ${usage.pwm}
  ${description.pwm}

  ${usage.servo}
  ${description.servo}

  ${usage.dht}
  ${description.dht}

  ${usage.ds18b20}
  ${description.ds18b20}

  ${usage.ledchain}
  ${description.ledchain}

For more help, issue: ${b('rpi')} ${u('command')} ${b('-h')}`,
  info: `${description.info}

Usage: ${b('rpi')} ${usage.info}

Parameters:
  ${b('-h')}, ${b('--help')}
  Print this help and exit.

  ${b('-n')}, ${b('--noWhiteSpace')}
  Do not include spaces nor newlines in output.

  ${b('-s')}, ${b('--sortKeys')}
  Sort object key/value pairs alphabetically on key.`,
  state: `${description.state}

Usage: ${b('rpi')} ${usage.state}

Parameters:
  ${b('-h')}, ${b('--help')}
  Print this help and exit.

  ${b('-n')}, ${b('--noWhiteSpace')}
  Do not include spaces nor newlines in output.

  ${b('-s')}, ${b('--sortKeys')}
  Sort object key/value pairs alphabetically on key.`,
  test: `${description.test}

Usage: ${b('rpi')} ${usage.test}

Parameters:
  ${b('-h')}, ${b('--help')}
  Print this help and exit.

  ${b('-n')}, ${b('--noWhiteSpace')}
  Do not include spaces nor newlines in output.

  ${b('-s')}, ${b('--sortKeys')}
  Sort object key/value pairs alphabetically on key.`,
  led: `${description.led}
Note that this command only works on Raspberry Pi models
that support controlling the power LED, as reported by ${b('rpi info')}.

Usage: ${b('rpi')} ${usage.led}

Parameters:
  ${b('-h')}, ${b('--help')}
  Print this help and exit.

  ${b('on')}
  Turn power LED on.

  ${b('off')}
  Turn power LED off.
  
  When neither ${b('on')} nor ${b('off')} is specified,
  the current state of the power LED is reported.`,
  eventlog: `${description.eventlog}

Usage: ${b('rpi')} ${usage.eventlog}

Paramerers:
  ${b('-h')}, ${b('--help')}
  Print this help and exit.

  ${u('gpio')}
  Log events for GPIO ${u('gpio')}.
  Default: all user GPIOs on the Rapberry Pi model.
  Note that ${b('rgpio')} only report state changes to input GPIOs.`,
  gpio: `${description.gpio}

Usage: ${b('rpi')} ${usage.gpio}

Paramerers:
  ${b('-h')}, ${b('--help')}
  Print this help and exit.

  ${u('gpio')}
  Read or control GPIO ${u('gpio')}.

  ${b('high')}
  Set GPIO high.

  ${b('low')}
  Set GPIO low.
  
  When neither ${b('high')} nor ${b('low')} is specified,
  the current state of the GPIO is reported.`,
  pwm: `${description.pwm}

Usage: ${b('rpi')} ${usage.pwm}

Paramerers:
  ${b('-h')}, ${b('--help')}
  Print this help and exit.

  ${u('gpio')}
  Read or control GPIO ${u('gpio')}.

  ${u('dutyCycle')}
  Set PWM duty cycle to ${u('dutyCycle')} (between 0% and 100%).

  When no duty cycle is specified, the current duty clycle of the GPIO is reported.
  Note that ${b('rgpio')} doesn't support reading the duty cycle.`,
  servo: `${description.servo}

Usage: ${b('rpi')} ${usage.servo}

Paramerers:
  ${b('-h')}, ${b('--help')}
  Print this help and exit.

  ${u('gpio')}
  Read or control GPIO ${u('gpio')}.

  ${u('pulseWidth')}
  Set servo pulse width to ${u('pulseWidth')} (between 500 and 2500, or 0 for off).

  When no pulse width is specified, the current pulse width of the GPIO is reported.
  Note that ${b('rgpio')} doesn't support reading the pulse width.`,
  dht: `${description.dht}

Usage: ${b('rpi')} ${usage.dht}

Paramerers:
  ${b('-h')}, ${b('--help')}
  Print this help and exit.

  ${u('gpio')}
  GPIO pin for DHTxx sensor.`,
  ds18b20: `${description.ds18b20}

Usage: ${b('rpi')} ${usage.ds18b20}

Paramerers:
  ${b('-h')}, ${b('--help')}
  Print this help and exit.

  ${u('id')}
  ID of the DS18B20 sensor.
  The sensor is read from ${b(ds18b20.prefix)}${u('id')}${b(ds18b20.postfix)}.`,
  ledchain: `${description.ledchain}

Usage: ${b('rpi')} ${usage.ledchain}

Parameters:
  ${b('-h')}, ${b('--help')}
  Print this help and exit.

  ${b('-B')}, ${b('--blinkt')}
  Control Pimoroni Blinkt! LED chain (default).
  Sets clock to GPIO 24, data to GPIO 23, and number of LEDs to 8.
  You can change these with the ${b('-c')}, ${b('-d')}, and ${b('-n')} options.

  ${b('-F')}, ${b('--fanshim')}
  Control Pimoroni FanShim LED.
  Sets clock to GPIO 14, data to GPIO 15, and number of LEDs to 1.
  You can change these with the ${b('-c')}, ${b('-d')}, and ${b('-n')} options.

  ${b('-P')}, ${b('--p9813')}
  Control P9813-based LED chain.
  Sets clock to GPIO 10, data to GPIO 11, and number of LEDs to 2.
  You can change these with the ${b('-c')}, ${b('-d')}, and ${b('-n')} options.

  ${b('-c')} ${u('gpio')}, ${b('--clock=')}${u('gpio')}
  GPIO pin for LED chain clock signal.

  ${b('-d')} ${u('gpio')}, ${b('--data=')}${u('gpio')}
  GPIO pin for LED chain data signal.

  ${b('-n')} ${u('nLeds')}, ${b('--nLeds=')}${u('nLeds')}
  Number of LEDs in the LED chain.

  ${b('-b')} ${u('brightness')}, ${b('--brightness=')}${u('brightness')}
  Set brightness between 0 and 255 (default: 255).

  ${b('colorloop')}
  Start color loop.

  ${b('cylon')}
  Start Cylon eye.

  ${b('off')}
  Turn off all LEDs.`
}

function toHex (n) {
  return '0x' + ('00000000' + n.toString(16).toUpperCase()).slice(-8)
}

class RpiTool extends CommandLineTool {
  constructor (packageJson) {
    super(packageJson ?? defaultPackageJson, { mode: 'command', debug: false })
    this.usage = usage.rpi
  }

  async main () {
    try {
      this._clargs = this.parseArguments()
      let Client
      if (this._clargs.port === 8888) {
        await import('../lib/GpioClient/Pigpio.js')
        Client = GpioClient.Pigpio
        delete this._clargs.options.user
        delete this._clargs.options.password
      } else {
        await import('../lib/GpioClient/Rgpio.js')
        Client = GpioClient.Rgpio
      }
      this.pi = new Client(this._clargs.options)
      this.pi
        .on('error', (error) => { this.warn(error) })
        .on('warning', (error) => { this.warn(error) })
        .on('connect', (hostname, port) => {
          this.debug('connected to %s:%d', hostname, port)
        })
        .on('disconnect', (hostname, port) => {
          this.debug('disconnected from %s:%d', hostname, port)
        })
        .on('command', (cmd, params) => {
          this.vdebug('%s %j', this.pi.commandName(cmd), params)
        })
        .on('response', (cmd, result) => {
          this.vdebug('%s => %j', this.pi.commandName(cmd), result)
        })
        .on('send', (data) => { this.vvdebug('send %s', toHexString(data)) })
        .on('data', (data) => { this.vvdebug('recv %s', toHexString(data)) })
        .on('message', (message) => { this.debug(message) })
      this.name = 'rpi ' + this._clargs.command
      this.usage = `${b('rpi')} ${usage[this._clargs.command]}`
      this.help = help[this._clargs.command]
      await this[this._clargs.command](this._clargs.args)
    } catch (error) {
      this.error(error)
    }
    try {
      await this.ledChain?.disconnect(true)
      await this.pi?.disconnect()
    } catch (error) {
      this.error(error)
    }
  }

  async destroy () {
    await this.ledChain?.disconnect(true)
    await this.pi?.disconnect()
    delete this.pi
  }

  parseArguments () {
    const parser = new CommandLineParser(this)
    const clargs = {
      options: {
        host: process.env.LG_ADDR || process.env.PIGPIO_ADDR || 'localhost',
        user: process.env.LG_USER || 'homebridge-rpi',
        password: process.env.LG_PASS || '',
        timeout: 15
      },
      port: process.env.LG_ADDR == null && process.env.PIGPIO_ADDR != null ? 8888 : 8889
    }
    parser
      .helpFlag('h', 'help', help.rpi)
      .debugFlag('D', 'debug')
      .versionFlag('V', 'version')
      .option('H', 'host', (value) => {
        const { hostname, port } = toHost(value, { key: 'host', userInput: true })
        clargs.hostname = hostname
        clargs.port = port
        clargs.options.host = value
      })
      .option('U', 'user', (value) => {
        clargs.options.user = toString(value, { key: 'user', nonEmpty: true, userInput: true })
      })
      .option('P', 'password', (value) => {
        clargs.options.password = toString(value, { key: 'password', nonEmpty: true, userInput: true })
      })
      .option('t', 'timeout', (value) => {
        clargs.options.timeout = toInt(value, { key: 'timeout', min: 1, max: 60, userInput: true })
      })
      .parameter('command', (value) => {
        if (usage[value] == null || typeof this[value] !== 'function') {
          throw new UsageError(`${value}: unknown command`)
        }
        clargs.command = value
      })
      .remaining((list) => { clargs.args = list })
      .parse()
    return clargs
  }

  async #getInfo () {
    const { SystemInfo, parseRpiCpuInfo } = await import('hb-lib-tools/SystemInfo')
    let info
    if (['localhost', '127.0.0.1'].includes(this._clargs.options.host)) {
      const systemInfo = new SystemInfo({ logger: this })
      await systemInfo.init()
      if (systemInfo.hwInfo._kind !== 'rpi') {
        throw new Error('localhost: not a Rapsberry Pi')
      }
      info = systemInfo.hwInfo
    } else {
      const cpuInfo = await this.pi.readFile('/proc/cpuinfo')
      info = parseRpiCpuInfo(cpuInfo)
    }
    info.gpioMask = toHex(info.gpioMask)
    return info
  }

  async #getIState (noPowerLed, noFan) {
    const { RpiInfo } = await import('../lib/RpiInfo.js')
    let state
    if (['localhost', '127.0.0.1'].includes(this._clargs.options.host)) {
      if (this.rpiInfo == null) {
        this.rpiInfo = new RpiInfo()
        this.rpiInfo
          .on('readFile', (fileName) => {
            this.debug('read file %s', fileName)
          })
          .on('exec', (cmd) => {
            this.debug('exec %s', cmd)
          })
      }
      state = await this.rpiInfo.getState(noPowerLed, noFan)
    } else {
      await this.pi.shell('getState')
      const text = await this.pi.readFile('/tmp/getState.json')
      state = RpiInfo.parseState(text)
    }
    state.throttled = toHex(state.throttled)
    return state
  }

  #parseCommandArgs (...args) {
    const parser = new CommandLineParser(this)
    const clargs = { options: {} }
    parser
      .helpFlag('h', 'help', this.help)
      .flag('n', 'noWhiteSpace', () => {
        clargs.options.noWhiteSpace = true
      })
      .flag('s', 'sortKeys', () => {
        clargs.options.sortKeys = true
      })
      .parse(...args)
    this.jsonFormatter = new JsonFormatter(clargs.options)
  }

  async info (...args) {
    this.#parseCommandArgs(...args)
    const info = await this.#getInfo()
    const json = this.jsonFormatter.stringify(info)
    this.print(json)
  }

  async state (...args) {
    this.#parseCommandArgs(...args)
    const info = await this.#getInfo()
    const state = await this.#getIState(!info.supportsPowerLed, !info.supportsFan)
    const json = this.jsonFormatter.stringify(state)
    this.print(json)
  }

  async test (...args) {
    this.#parseCommandArgs(...args)
    const info = await this.#getInfo()
    while (this.pi != null) {
      try {
        const state = await this.#getIState(!info.supportsPowerLed, !info.supportsFan)
        const json = this.jsonFormatter.stringify(state)
        this.print(json)
      } catch (error) {
        this.warn(error)
      }
      await timeout(5000)
    }
  }

  async led (...args) {
    const { RpiInfo } = await import('../lib/RpiInfo.js')
    const clargs = { options: {} }
    const parser = new CommandLineParser(this)
    parser
      .helpFlag('h', 'help', this.help)
      .remaining((value) => {
        if (value.length > 1) {
          throw new UsageError('too many parameters')
        }
        if (value.length === 1) {
          if (value[0] !== 'on' && value[0] !== 'off') {
            throw new UsageError(`${value[0]}: unknown state`)
          }
          clargs.options.on = value[0] === 'on'
        }
      })
      .parse(...args)
    const info = await this.#getInfo()
    if (!info.supportsPowerLed) {
      throw new Error(
        `${this._clargs.options.host}: Raspberry Pi ${info.model}: no power LED support`
      )
    }
    if (clargs.options.on != null) {
      await this.pi.writeFile(RpiInfo.powerLed, clargs.options.on ? '1' : '0')
    }
    const { powerLed } = await this.#getIState(false, true)
    this.print(powerLed ? 'on' : 'off')
  }

  async eventlog (...args) {
    const { gpioMask, model } = await this.#getInfo()
    let mask = 0
    const parser = new CommandLineParser(this)
    parser
      .helpFlag('h', 'help', this.help)
      .remaining((list) => {
        for (const i in list) {
          const gpio = toInt(list[i], { key: `gpio[${i}]`, min: 0, max: 31, userInput: true })
          const bit = 1 << gpio
          this.debug('gpio %d, bit %d', gpio, bit)
          if ((bit & gpioMask) === 0) {
            throw new UsageError(`gpio[${i}]: GPIO ${gpio}: not available on Raspberry Pi ${model}`)
          }
          mask |= bit
          this.pi.on('gpio' + gpio, (payload) => {
            this.print('gpio %d: %s', gpio, payload.value ? 'high' : 'low')
          })
        }
      })
      .parse(...args)
    this.pi.on('listen', (mask) => { this.debug('listening for %s', this.pi.vmap(mask)) })
    if (mask === 0) {
      this.pi.on('notification', (payload) => {
        this.print(
          '%s (0x%s, tick: %d)', this.pi.vmap(payload.map), toHexString(payload.map, 8), payload.tick >>> 0
        )
      })
    }
    this.pi.mask = mask === 0 ? gpioMask : mask
    await this.pi.listen()
    await new Promise(() => {})
  }

  async gpio (...args) {
    const clargs = {}
    const parser = new CommandLineParser(this)
    parser
      .helpFlag('h', 'help', this.help)
      .parameter('gpio', (value) => {
        clargs.gpio = toInt(value, { key: 'gpio', min: 0, max: 31, userInput: true })
      })
      .remaining((value) => {
        if (value.length > 1) {
          throw new UsageError('too many parameters')
        }
        if (value.length === 1) {
          if (value[0] !== 'high' && value[0] !== 'low') {
            throw new UsageError(`${value[0]}: unknown state`)
          }
          clargs.value = value[0] === 'high' ? 1 : 0
        }
      })
      .parse(...args)
    const { gpioMask, model } = await this.#getInfo()
    const bit = 1 << clargs.gpio
    if ((bit & gpioMask) === 0) {
      throw new UsageError(`gpio: GPIO ${clargs.gpio}: not available on Raspberry Pi ${model}`)
    }
    if (clargs.value != null) {
      await this.pi.write(clargs.gpio, clargs.value)
    }
    const value = await this.pi.read(clargs.gpio)
    this.print(value ? 'high' : 'low')
  }

  async pwm (...args) {
    const clargs = {}
    const parser = new CommandLineParser(this)
    parser
      .helpFlag('h', 'help', this.help)
      .parameter('gpio', (value) => {
        clargs.gpio = toInt(value, { key: 'gpio', min: 0, max: 31, userInput: true })
      })
      .remaining((value) => {
        if (value.length > 1) {
          throw new UsageError('too many parameters')
        }
        if (value.length === 1) {
          clargs.value = toInt(value[0], { key: 'dutyCycle', min: 0, max: 100, userInput: true })
        }
      })
      .parse(...args)
    const { gpioMask, model } = await this.#getInfo()
    const bit = 1 << clargs.gpio
    if ((bit & gpioMask) === 0) {
      throw new UsageError(`gpio: GPIO ${clargs.gpio}: not available on Raspberry Pi ${model}`)
    }
    if (clargs.value != null) {
      await this.pi.writePwm(clargs.gpio, clargs.value)
    }
    if (this.pi.port === 8888) {
      const value = Math.round((await this.pi.command(
        this.pi.commands.GDC, clargs.gpio
      )).status / 2.55)
      this.print(value)
    } else if (clargs.value == null) {
      this.warn('reading of duty cycle not supported by rgpio')
    } else {
      this.print(clargs.value)
    }
  }

  async servo (...args) {
    const clargs = {}
    const parser = new CommandLineParser(this)
    parser
      .helpFlag('h', 'help', this.help)
      .parameter('gpio', (value) => {
        clargs.gpio = toInt(value, { key: 'gpio', min: 0, max: 31, userInput: true })
      })
      .remaining((value) => {
        if (value.length > 1) {
          throw new UsageError('too many parameters')
        }
        if (value.length === 1) {
          clargs.value = toInt(value[0], { key: 'pulseWidth', min: 0, max: 2500, userInput: true })
          if (clargs.value !== 0) {
            clargs.value = toInt(value[0], { key: 'pulseWidth', min: 500, max: 2500, userInput: true })
          }
        }
      })
      .parse(...args)
    const { gpioMask, model } = await this.#getInfo()
    const bit = 1 << clargs.gpio
    if ((bit & gpioMask) === 0) {
      throw new UsageError(`gpio: GPIO ${clargs.gpio}: not available on Raspberry Pi ${model}`)
    }
    if (clargs.value != null) {
      await this.pi.writeServo(clargs.gpio, clargs.value)
    }
    if (this.pi.port === 8888) {
      const value = (await this.pi.command(this.pi.commands.GPW, clargs.gpio)).status
      this.print(value)
    } else if (clargs.value == null) {
      this.warn('reading of pulse width not supported by rgpio')
    } else {
      this.print(clargs.value)
    }
  }

  async dht (...args) {
    const clargs = {}
    const parser = new CommandLineParser(this)
    parser
      .helpFlag('h', 'help', this.help)
      .parameter('gpio', (value) => {
        clargs.gpio = toInt(value, { key: 'gpio', min: 0, max: 31, userInput: true })
      })
      .parse(...args)
    const { gpioMask, model } = await this.#getInfo()
    const bit = 1 << clargs.gpio
    if ((bit & gpioMask) === 0) {
      throw new UsageError(`gpio: GPIO ${clargs.gpio}: not available on Raspberry Pi ${model}`)
    }
    this.pi
      .on('listen', (mask) => { this.debug('listening for %s', this.pi.vmap(mask)) })
    const { DhtClient } = await import('../lib/DhtClient.js')
    const dht = new DhtClient(this, this.pi, clargs.gpio)
    this.pi.mask = 1 << clargs.gpio
    await this.pi.listen()
    const { temperature, humidity } = await dht.read()
    this.print('temperature: %dº', temperature)
    this.print('humidity: %d%%', humidity)
  }

  async ds18b20 (...args) {
    const clargs = {}
    const parser = new CommandLineParser(this)
    parser
      .helpFlag('h', 'help', this.help)
      .parameter('id', (value) => {
        clargs.id = toString(value, { key: 'id', nonEmpty: true, userInput: true })
        if (!ds18b20.validId(clargs.id)) {
          throw new UsageError(`${clargs.id}: invalid DS18B20 ID`)
        }
      })
      .parse(...args)
    const temp = await this.pi.readFile(ds18b20.fileName(clargs.id))
    this.print('temperature: %dº', parseInt(temp) / 1000)
  }

  async ledchain (...args) {
    const clargs = {
      mode: 'cylon',
      type: 'Blinkt',
      config: {
        gpioClock: 24,
        gpioData: 23,
        nLeds: 8
      },
      brightness: 255
    }
    const parser = new CommandLineParser(this)
    parser
      .helpFlag('h', 'help', this.help)
      .flag('B', 'blinkt', () => {
        clargs.type = 'Blinkt'
        clargs.config = {
          gpioClock: 24,
          gpioData: 23,
          nLeds: 8
        }
      })
      .flag('F', 'fanshim', () => {
        clargs.type = 'Blinkt'
        clargs.config = {
          gpioClock: 14,
          gpioData: 15,
          nLeds: 1
        }
      })
      .flag('P', 'p9813', () => {
        clargs.type = 'P9813'
        clargs.config = {
          gpioClock: 10,
          gpioData: 11,
          nLeds: 2
        }
      })
      .option('c', 'gpioClock', (value) => {
        clargs.config.gpioClock = toInt(value, { key: 'clock', min: 0, max: 31, userInput: true })
      })
      .option('d', 'gpioData', (value) => {
        clargs.config.gpioData = toInt(value, { key: 'data', min: 0, max: 31, userInput: true })
      })
      .option('n', 'nLeds', (value) => {
        clargs.config.nLeds = toInt(value, { key: 'nLeds', min: 1, max: 1024, userInput: true })
      })
      .option('b', 'brightness', (value) => {
        clargs.brightness = toInt(value, { key: 'brightness', min: 0, max: 255, userInput: true })
      })
      .parameter('mode', (value) => {
        if (!['colorloop', 'cylon', 'off'].includes(value)) {
          throw new UsageError(`${value}: unknown mode`)
        }
        clargs.mode = value
      })
      .parse(...args)

    // Check if RPi model supports specified GPIOs.
    const { gpioMask, model } = await this.#getInfo()
    if (((1 << clargs.config.gpioClock) & gpioMask) === 0) {
      throw new UsageError(
        `clock: GPIO ${clargs.config.gpioClock}: not available on Raspberry Pi ${model}`
      )
    }
    if (((1 << clargs.config.gpioClock) & gpioMask) === 0) {
      throw new UsageError(
        `data: GPIO ${clargs.config.gpioClock}: not available on Raspberry Pi ${model}`
      )
    }

    const { LedChainClient } = await import('../lib/LedChainClient.js')
    await import(`../lib/LedChainClient/${clargs.type}.js`)
    this.ledChain = new LedChainClient[clargs.type](this.pi, clargs.config)
    this.ledChain
      .on('led', (id, led) => {
        this.vdebug('led %d: %j', id, led)
      })
    await this.ledChain.init(true)
    if (clargs.mode === 'off') {
      return
    }
    process.removeAllListeners('SIGINT')
    process.on('SIGINT', () => {
      this.log('got SIGINT: stopping ledchain %s', clargs.mode)
      this.ledChain.stop()
    })
    await this.ledChain[clargs.mode](clargs.brightness)
  }
}

export { RpiTool }
