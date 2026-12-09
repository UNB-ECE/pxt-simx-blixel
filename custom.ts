/**
 * Development harness for the UNB Dev Board simulator panel.
 *
 * The real state comes from `UNB-ECE/pxt-unbdev-board` (channel
 * "unb-ece/pxt-unbdev-board"). These blocks let you drive the panel from a
 * standalone MakeCode project while working on the simx app. Do not add this
 * harness and the real extension to the same project.
 */
namespace UNBdevSimxHarness {
    const SIMX_CHANNEL = "unb-ece/pxt-unbdev-board"

    let pixels = [0, 0, 0, 0, 0]
    let brightness = 255
    let motorEnabled = false
    let leftDirection = "brake"
    let leftSpeed = 0
    let rightDirection = "brake"
    let rightSpeed = 0

    function clampByte(value: number): number {
        return Math.clamp(0, 255, Math.round(value))
    }

    function clampSpeed(value: number): number {
        return Math.clamp(0, 100, Math.round(value))
    }

    function pixelsJson(): string {
        let json = "["
        for (let i = 0; i < 5; i++) {
            if (i > 0) json += ","
            json += (pixels[i] & 0xffffff).toString()
        }
        return json + "]"
    }

    function motorStateJson(direction: string, speed: number): string {
        return '{"direction":"' + direction + '","speed":' + speed.toString() + "}"
    }

    //% shim=TD_NOOP
    function send(json: string): void {
        control.simmessages.send(SIMX_CHANNEL, control.createBufferFromUTF8(json), false)
    }

    //% shim=TD_NOOP
    function sendBlixel(): void {
        send('{"v":1,"type":"blixel","pixels":' + pixelsJson() +
            ',"brightness":' + clampByte(brightness).toString() + '}')
    }

    //% shim=TD_NOOP
    function sendMotor(side: string, direction: string, speed: number): void {
        send('{"v":1,"type":"motor","motor":"' + side + '","direction":"' +
            direction + '","speed":' + clampSpeed(speed).toString() + '}')
    }

    //% shim=TD_NOOP
    function sendState(): void {
        send('{"v":1,"type":"state","blixel":{"pixels":' + pixelsJson() +
            ',"brightness":' + clampByte(brightness).toString() +
            '},"motors":{"enabled":' + (motorEnabled ? "true" : "false") +
            ',"left":' + motorStateJson(leftDirection, leftSpeed) +
            ',"right":' + motorStateJson(rightDirection, rightSpeed) + '}}')
    }

    // Not marked TD_NOOP: a shim function cannot be passed as a value to
    // `onReceived`.
    function handleMessage(message: Buffer): void {
        if (message.toString().indexOf('"ready"') >= 0) sendState()
    }

    //% shim=TD_NOOP
    export function register(): void {
        control.simmessages.onReceived(SIMX_CHANNEL, handleMessage)
        send('{"v":1,"type":"init","caps":["blixel","motors"]}')
    }
    register()

    //% block="set all panel LEDs to $colour"
    //% colour.shadow="colorNumberPicker"
    export function setAll(colour: number): void {
        for (let i = 0; i < 5; i++) pixels[i] = colour & 0xffffff
        sendBlixel()
    }

    //% block="set panel LED $index to $colour"
    //% index.min=1 index.max=5 index.defl=1
    //% colour.shadow="colorNumberPicker"
    export function setPixel(index: number, colour: number): void {
        pixels[Math.clamp(1, 5, Math.round(index)) - 1] = colour & 0xffffff
        sendBlixel()
    }

    //% block="set panel brightness to $percent %"
    //% percent.min=0 percent.max=100 percent.defl=50
    export function setBrightness(percent: number): void {
        brightness = clampByte(percent * 2.55)
        sendBlixel()
    }

    //% block="run both panel motors forward at $speed %"
    //% speed.min=0 speed.max=100 speed.defl=50
    export function runForward(speed: number): void {
        leftDirection = "forward"
        leftSpeed = clampSpeed(speed)
        rightDirection = "forward"
        rightSpeed = clampSpeed(speed)
        sendMotor("left", leftDirection, leftSpeed)
        sendMotor("right", rightDirection, rightSpeed)
    }

    //% block="stop panel motors"
    export function stopAll(): void {
        leftDirection = "brake"
        leftSpeed = 0
        rightDirection = "brake"
        rightSpeed = 0
        sendMotor("left", leftDirection, 0)
        sendMotor("right", rightDirection, 0)
    }

    //% block="panel motor driver $enabled"
    export function enableMotor(enabled: boolean): void {
        motorEnabled = enabled
        send('{"v":1,"type":"motor-enable","enabled":' +
            (enabled ? "true" : "false") + '}')
    }
}
