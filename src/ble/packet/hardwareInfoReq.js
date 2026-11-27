import { PackBase } from "./packBase.js";

class HardwareInfoReq extends PackBase {
  constructor() {
    super();
    this.bleBool = true;
  }

  assemble() {
    const cmd = [];
    
    if (this.bleBool) {
      cmd.push(0xE0);
    } else {
      cmd.push(0x13);
      cmd.push(0xE0);
    }
    return cmd;
  }

  parse(cmd) {
    throw new Error("Method not implemented.");
  }
}

export { HardwareInfoReq };