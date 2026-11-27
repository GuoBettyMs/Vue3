class DP3005Model{
    generalSettings=[
        {
            icon:"battery",
            title:"chargeLimit",
            value:"90%"
        },
        {
            icon:"volume",
            title:"volume",
            value:"High"
        },
        {
            icon:"screen-off",
            title:"autoScreen",
            value:"Off"
        },
        {
            icon:"shutdown",
            title:"autoShutdown",
            value:"30min"
        },
        // {
        //     icon:"screen",
        //     title:"screen",
        //     value:"Horizontal"
        // },
        {
            icon:"subtract",
            title:"rampStep",
            value:"500mV/100ms"
        },
        // {
        //     icon:"voltage",
        //     title:"Voltage Tracking",
        //     value:"On"
        // },
        {
            icon:'drop',
            title:"lineUsb",
            value:"Off"
        },
        {
            icon:"delay",
            title:"ocpDelay",
            value:"50ms"
        }
    ]
    systemSettings=[
        {
            icon:"test",
            title:"systemTest",
            value:""
        },
        {
            icon:"factory",
            title:"factoryReset",
            value:""
        },
        {
            icon:"revert",
            title:"restoreFirmware",
            value:""
        },
        {
            icon:"manual",
            title:"operateManual",
            value:""
        },
        {
            icon:"version",
            title:"systemVer",
            value:"1.1.1"
        },
        
    ]
    selectSettings={
        "chargeLimit":["80%","85%","90%","95%","100%"],
        "volume":["muted","Low","Medium","High"],
        "autoScreen":["Off","30 "],
        "autoShutdown":["Off","5 ","10 ","15 ","20 ","30 "],//0 5 10 15 20 30
        // "screen":["Vertical","Horizontal"],
        "rampStep":["0.1V/0.1 ","0.2V/0.1 ","0.3V/0.1 ","0.4V/0.1 ","0.5V/0.1 ","0.6V/0.1 ","0.7V0.1 ","0.8V/0.1 ","0.9V/0.1 ","1V/0.1 "],//0.1-1.0

        // "Voltage Tracking":["Off","On"],
        "lineUsb":["Off","0.1V@5A","0.2V@5A","0.3V@5A","0.4V@5A","0.5V@5A","0.6V@5A","0.7V@5A","0.8V@5A","0.9V@5A","1.0V@5A"],
        "ocpDelay":["50 ","100 ","200 ","300 ","500 ","1000 "],//50 100 200 300 500 1000
        "systemTest":["not self-inspection","self-inspection"],
        "factoryReset":["not restore factory Settings","restore factory Settings"]

    }
    cellsArray = [1,2,3,4,5,6]
    cellsLiFeArray = [1,2,3,4,5,6,7,8]
    cellsPbArray = [1,2,3,4,5,6,7,8,9,10,11,12]
    chargeSettings=[
        {
            icon:"chemistry",
            title:"Chemistry",
            data:["LiHv","LiPo","Lilon","LiFe","Pb","NiMH/Cd"],
            optionValue:0
        },
        {
            icon:"condition",
            title:"Condition",
            data:["4.17","4.18","4.19","4.20","4.21","4.22"],
            optionValue:4.18
        },
        {
            icon:"cells",
            title:"Cells",
            data:this.cellsArray,
            optionValue:3
        },
        {
            icon:"current",
            title:"Current",
            data:[],
            optionValue:0.1
        },
        {
            icon:"lastData",
            title:"LastData",
            data:[
                {
                    subtitle:"batteryType",
                    value:"-- --"
                },
                {
                    subtitle:"capacity",
                    value:"-- mAh"
                },
                {
                    subtitle:"energy",
                    value:"-- Wh"
                },
                {
                    subtitle:"time",
                    value:"--:--:--"
                },
            ]
        },
    ]
    chemistryArray=["LiHv","LiPo","Lilon","LiFe","Pb","NiMH/Cd"]
    chemistryVoltage={
        "LiHv":{
            recommendValue:parseFloat(4.35),
            lists:[]
        },
        "LiPo":{
            recommendValue:parseFloat(4.20).toFixed(2),
            lists:[]
        },
        "Lilon":{
            recommendValue:parseFloat(4.10).toFixed(2),
            lists:[]
        },
        "LiFe":{
            recommendValue:parseFloat(3.65),
            lists:[]
        },
        "Pb":{
            recommendValue:parseFloat(2.40).toFixed(2),
            lists:[]
        },
        "NiMH/Cd":{
            recommendValue:8,
            lists:[]
        }
    }

    eMarkDelayArray = [
        "~1m <10ns ",~"2m 10ns to 20ns", "~3m 20ns to 30ns", "~4m 30ns to 40ns", "~5m 40ns to 50ns" ,
        "~6m 50ns to 60ns" ,"~7m 60ns to 70ns" ,"~100m 1000ns" ,"~200m 2000ns" ,"~300m 3000ns"
    ]
    eMarkSpeedArray = [
        "USB2.0 only (480Mbps)", "USB3.2 Gen1 (5Gbps)", "USB3.2/USB4 Gen2 (10Gbps/20Gbps)", "USB4 Gen3 (40Gbps)" ,"USB4 Gen4 (80Gbps)"
    ]
    eMarkFormatArray = ["V:1", "V:2", "V:3"]


    constructor(maxChargeSettingCurrent = 5.0){
        this.maxChargeSettingCurrent = maxChargeSettingCurrent
        this.setChemistryVolData()
        // this.chargeSettings[1].data = this.chemistryVoltage["LiFe"].lists
    }
    setChemistryVolData(){
        for (let i = 4.25; i <= 4.45; i += 0.02) {
            this.chemistryVoltage["LiHv"].lists.push(parseFloat(i).toFixed(2));
        }
        for (let i = 4.15; i <= 4.25; i += 0.01) {            
            this.chemistryVoltage["LiPo"].lists.push(parseFloat(i).toFixed(2));
        }
        for (let i = 4.05; i <= 4.15; i += 0.01) {
            this.chemistryVoltage["Lilon"].lists.push(parseFloat(i).toFixed(2));
        }
        for (let i = 3.60; i <= 3.70; i += 0.01) {
            this.chemistryVoltage["LiFe"].lists.push(parseFloat(i).toFixed(2));
        }
        for (let i = 2.35; i <= 2.45; i += 0.01) {
            this.chemistryVoltage["Pb"].lists.push(parseFloat(i).toFixed(2));
        }
        for (let i = 3; i <= 13; i += 1) {
            this.chemistryVoltage["NiMH/Cd"].lists.push(parseFloat(i).toFixed(0));
        }

        this.chargeSettings[3].data = []   // 清空旧数据
        for (let i = 0.1; i <= this.maxChargeSettingCurrent; i += 0.1) {
            this.chargeSettings[3].data.push(parseFloat(i).toFixed(1))
        }
    }

    // 新增方法：更新上限并重新生成数据
    updateMaxChargeSettingCurrent(newMax) {
        this.maxChargeSettingCurrent = newMax
        this.setChemistryVolData()
    }
}
export{
    DP3005Model
}