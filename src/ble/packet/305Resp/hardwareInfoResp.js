import { PackBase } from "../packBase.js";
import { getByte } from "../../../utils/constant.js";

class HardwareInfoResp extends PackBase {
  index = 0
  constructor(index) {
    super()
    this.bleBool = true;
    this.index = index
    this.deviceId = [],
    this.hardwareMainVersionId = -1,
    this.hardwareSubVersionId = 0,
    this.hardwareMendVersionId = 0,
    this.hardwareLayoutVersionId = 0,
    this.bootMainVersionId = 0,
    this.bootSubVersionId = 0,
    this.bootMendVersionId = 0,
    this.bootCompileVersionId = 0,
    this.appMainVersionId = 0,
    this.appSubVersionId = 0,
    this.appMendVersionId = 0,
    this.appCompileVersionId = 0,

    this.bleMainHardwareVersion = 0
    this.bleSubHardwareVersion = 0
    this.bleMainSoftwareVersion = 0
    this.bleSubSoftwareVersion = 0
    this.deviceName = []
  }

  assemble() {
    throw new Error('Method not implemented.');
  }

  parse(data) {
    if (data != null) {
      if (this.index == 5 && data.length < 35) {
        console.warn("硬件信息数据长度不足（至少需要35字节）");
        return this;
      }

      const indexRef = { index: this.index };
      if (this.index == 5) {
        for (let j = 0; j < 8; j++) {
          this.deviceId.push(getByte(data, indexRef));
        }

        this.hardwareMainVersionId = getByte(data, indexRef);
        this.hardwareSubVersionId = getByte(data, indexRef);
        this.hardwareMendVersionId = getByte(data, indexRef);
        this.hardwareLayoutVersionId = getByte(data, indexRef);

        this.bootMainVersionId = getByte(data, indexRef);
        this.bootSubVersionId = getByte(data, indexRef);
        this.bootMendVersionId = getByte(data, indexRef);
        this.bootCompileVersionId = getByte(data, indexRef);

        this.appMainVersionId = getByte(data, indexRef);
        this.appSubVersionId = getByte(data, indexRef);
        this.appMendVersionId = getByte(data, indexRef);
        this.appCompileVersionId = getByte(data, indexRef);

        for (let i = 0; i < 10; i++) {
          this.deviceName.push(getByte(data, indexRef));
        }
      } else {
        // this.appMainVersionId = getByte(data, indexRef);
        // this.appSubVersionId = getByte(data, indexRef);
        // this.appMendVersionId = getByte(data, indexRef);
        // this.appCompileVersionId = getByte(data, indexRef);
        this.bleMainHardwareVersion = getByte(data, indexRef);
        this.bleSubHardwareVersion = getByte(data, indexRef);
        this.bleMainSoftwareVersion = getByte(data, indexRef);
        this.bleSubSoftwareVersion = getByte(data, indexRef);
        for (let j = 0; j < 8; j++) {
          this.deviceId.push(getByte(data, indexRef));
        }

        if (data.length > 16) {
          this.hardwareMainVersionId = getByte(data, indexRef);
          this.hardwareSubVersionId = getByte(data, indexRef);
          this.hardwareMendVersionId = getByte(data, indexRef);
          this.hardwareLayoutVersionId = getByte(data, indexRef);
        }

      }

    }
  }
}

export { HardwareInfoResp };