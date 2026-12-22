# PopTown 的 micro:bit 倾斜控制器

Hold the board flat, LEDs facing up, USB edge away from you.

将 [poptown.hex](../public/controller/poptown.hex) 拖到开发板的 `MICROBIT` 盘，完成写入后保持 USB 数据线连接。写入会替换开发板上的现有程序。要先修改程序，可在[官方 Python 编辑器](https://python.microbit.org/)导入 [poptown.py](../public/controller/poptown.py)。

先把开发板平放，LED 朝上，USB 口朝远离自己的一侧。向左或向右倾斜，观察中间一排的光点。A、B 可以同时按下。

## 数据格式

[USB 串口](https://microbit-micropython.readthedocs.io/en/v2-docs/uart.html)使用 115200 波特、8 个数据位、无校验、1 个停止位。每 50 毫秒发送一行 ASCII，以单个 LF 字节结尾。

```text
PT1,-290,-410,1,0
```

`PT1` 后依次是[加速度计](https://microbit-micropython.readthedocs.io/en/v2-docs/accelerometer.html) X、Y 两轴的有符号整数读数（单位为毫 g），再接[按钮 A、B](https://microbit-micropython.readthedocs.io/en/v2-docs/button.html) 当前状态。按下是 1，松开是 0。LED 显示使用五档位置，串口发送原始读数。运行时偶尔可能因设备负载而延迟。

## 构建与核验

在项目根目录执行以下命令。工具依赖装在临时目录，构建会重新写出 `public/controller/poptown.hex`。

```sh
python3 hardware/check-controller.py
tools_dir="$(mktemp -d)"
npm install --prefix "$tools_dir" --ignore-scripts --no-audit --no-fund @microbit/microbit-fs@0.11.0 @microbit/microbit-universal-hex@0.3.1
NODE_PATH="$tools_dir/node_modules" node hardware/build-controller.cjs
```

模拟测试覆盖数据格式、采样时间、五个 LED 位置和两个按键的全部组合。构建脚本使用 curl 下载[官方 Python 编辑器指定的固件](https://github.com/microbit-foundation/python-editor-v3/blob/33282acb36fe4fe364b2b58f77ca117aedb17cfb/src/micropython/micropython.ts)，校验版本对应文件的 SHA-256 后，使用 [microbit-fs](https://github.com/microbit-foundation/microbit-fs) 写入程序。随后拆分[通用 HEX](https://tech.microbit.org/software/hex-format/)，核对 V1 和 V2 两个目标中的脚本和许可文件。所有检查均可脱离实物开发板运行。

固件包含 [V1 MicroPython 1.1.1](https://github.com/bbcmicrobit/micropython/releases/tag/v1.1.1) 和 [V2 MicroPython 2.1.2](https://github.com/microbit-foundation/micropython-microbit-v2/releases/tag/v2.1.2)。[原始许可和作者信息](./firmware-licenses.txt)也以 `LICENSE.txt` 放入两块板的文件系统。
