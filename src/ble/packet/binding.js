import { PackBase } from "./packBase.js";

class Binding extends PackBase {
  constructor() {
    super();
    this.uuid = [];
    this.fastBinding = 0;
    this.status = 0;
  }

  assemble() {
    const cmd = [];
    cmd.push(0x18);
    this.uuid.forEach((element) => {
      cmd.push(element);
    });
    cmd.push(this.fastBinding);
    cmd.push(this.status);
    return cmd;
  }

  parse(cmd) {
    throw new Error("Method not implemented.");
  }
}

export { Binding };