class BootInfoModel {
    constructor() {
        // 初始化属性，与 Swift 版本保持一致
        this.type = "A";
        this.offset = 0;
        this.blockSize = 0;
        this.support0x85Instruction = 0;
        this.appID = 0;
    }
    
    // 与 Swift 版本相同的 clear 方法，用于重置所有属性
    clear() {
        this.type = "A";
        this.offset = 0;
        this.blockSize = 0;
        this.support0x85Instruction = 0;
        this.appID = 0;
    }
}
export{
    BootInfoModel
}