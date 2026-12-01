import { GlobalFunction } from "@/utils/GlobalFunction.js" 

export class DP3005Req{
    bleBool = true
    // 设备信息
    get INFO_DATA(){
        return this.bleBool ? [0x12,0xC2] : new Uint8Array(GlobalFunction.processHexArray([0x00, 0xAA, 0x12, 0x01, 0xC2, 0x00]));
    } 
    get SEARCH_DATA (){
        return this.bleBool ? [0x12,0xC4] : new Uint8Array(GlobalFunction.processHexArray([0x00, 0xAA, 0x12, 0x01, 0xC4, 0x00]));
    } 
    get Programmable_DATA(){
        return this.bleBool ? [0x12,0xD4] : new Uint8Array(GlobalFunction.processHexArray([0x00, 0xAA, 0x12, 0x01, 0xD4, 0x00]));
    }
    get ProgrammableMain_DATA(){
        return this.bleBool ? [0x12,0xDC] : new Uint8Array(GlobalFunction.processHexArray([0x00, 0xAA, 0x12, 0x01, 0xDC, 0x00]));
    }
    get ProgrammableInfo_DATA(){
        return this.bleBool ? [0x12,0xDE] : new Uint8Array(GlobalFunction.processHexArray([0x00, 0xAA, 0x12, 0x01, 0xDE, 0x00]));
    }
    get PDOMain_DATA(){
        return this.bleBool ? [0x12,0xE4] : new Uint8Array(GlobalFunction.processHexArray([0x00, 0xAA, 0x12, 0x01, 0xE4, 0x00]));
    }
    // get PDOMainInfo_DATA(){
    //     return new Uint8Array(GlobalFunction.processHexArray([0x00, 0xAA, 0x12, 0x01, 0xE6, 0x00]));
    // }
    get ChargeInfo_DATA(){
        return this.bleBool ? [0x12,0xEC] : new Uint8Array(GlobalFunction.processHexArray([0x00, 0xAA, 0x12, 0x01, 0xEC, 0x00]));
    }
    get ChargeSearch_DATA(){
        return this.bleBool ? [0x12,0xEA] : new Uint8Array(GlobalFunction.processHexArray([0x00, 0xAA, 0x12, 0x01, 0xEA, 0x00]));
    }
    //USB连接判断指令
    RealTime_DATA = new Uint8Array(GlobalFunction.processHexArray([0x00, 0xAA, 0x12, 0x01, 0xBD, 0x00]))

    systemSetCmd(data){

        let cmd = [];
        let lengthD = Object.keys(data).length + (Object.keys(data).length == 9 ? 3 : 4);
        if(this.bleBool){
            cmd.push(0x12);
            cmd.push(0xC6);
        }else{
            cmd.push(0x00);
            cmd.push(0xAA);
            cmd.push(0x12);
            cmd.push(lengthD & 0xFF);
            cmd.push(0xC6);
        }
        
        cmd.push(data.perLimit & 0xFF);
        cmd.push(data.volume & 0xFF);
        cmd.push(data.screenOff & 0xFF);
        cmd.push(data.shutdown & 0xFF);
        cmd.push(data.screenDirection & 0xFF);
        cmd.push(data.slopeSteps & 0xFF);
        cmd.push((data.slopeSteps >> 8) & 0xFF );
        // cmd.push(data.voltageTrack & 0xFF);
        cmd.push(data.currentOver & 0xFF);
        cmd.push((data.currentOver >> 8) & 0xFF );
        cmd.push(data.systemCheck & 0xFF);
        cmd.push(data.recover & 0xFF);
        
        if(Object.keys(data).length > 9){
            cmd.push(data.usbLine & 0xFF);
            cmd.push((data.usbLine >> 8) & 0xFF );
        }
        
        
        if(!this.bleBool){
            cmd.push(0x00);
            // 添加0xAA处理
            cmd = GlobalFunction.add0xAA(cmd);
        }
        // console.log(data);
        
        return this.bleBool ? cmd : new Uint8Array(GlobalFunction.processHexArray(cmd));
    }

    connectCmd(data){
        let cmd = [];
        let lengthD = Object.keys(data).length + 3;//3

        if(this.bleBool){
            cmd.push(0x12);
            cmd.push(0xC8);

        }else{
            cmd.push(0x00);
            cmd.push(0xAA);
            cmd.push(0x12);
            cmd.push(lengthD & 0xFF);
            cmd.push(0xC8);
        }
        
        cmd.push(data.remoteCon & 0xFF);
        cmd.push(data.setVoltage & 0xFF);
        cmd.push((data.setVoltage >> 8) & 0xFF);
        cmd.push(data.setCurrent & 0xFF);
        cmd.push((data.setCurrent >> 8) & 0xFF);
        cmd.push(data.realChange & 0xFF);
        cmd.push(data.voltageSlow & 0xFF);
        cmd.push(data.currentOver & 0xFF);
        cmd.push(data.output & 0xFF);
        cmd.push(data.model & 0xFF);
        cmd.push(data.refresh & 0xFF);

        if(!this.bleBool){
            cmd.push(0x00);
            // 添加0xAA处理
            cmd = GlobalFunction.add0xAA(cmd);
        }

        return this.bleBool ? cmd : new Uint8Array(GlobalFunction.processHexArray(cmd));
    }

    pdoSearchCmd(id){
        let cmd = [];
        if(this.bleBool){
            cmd.push(0x12);
        }else{
            cmd.push(0x00);
            cmd.push(0xAA);
            cmd.push(0x12);
            cmd.push(0x02);
        }
        
        cmd.push(0xD0);

        cmd.push(id & 0xFF)
        if(!this.bleBool){
            cmd.push(0x00);
            // 添加0xAA处理
            cmd = GlobalFunction.add0xAA(cmd);
    
            return new Uint8Array(GlobalFunction.processHexArray(cmd));
        }
        return cmd
        
    }

    pdoWriteCmd(id,isLast,writeData){
        let cmd = [];
        let lengthD = writeData.items.length * 4  + 21
        if(this.bleBool){
            cmd.push(0x12);
        }else{
            cmd.push(0x00);
            cmd.push(0xAA);
            cmd.push(0x12);
            cmd.push(lengthD & 0xFF);
        }
        
        cmd.push(0xD2);
        cmd.push(id & 0xFF);

        const encoder = new TextEncoder();
        let names =  encoder.encode(writeData.name);
        // for(let i = 0;i<16;i++){
        //     cmd.push((names >> i*8) & 0xFF)
            
        // }
        for(let i = 0;i<16;i++){
            // cmd.push((names >> i*8) & 0xFF)
            cmd.push((i < names.length ? names[i] : 0) & 0xFF);

        }
        cmd.push(writeData.power & 0xFF)
        cmd.push(writeData.number & 0xFF)
        cmd.push(isLast & 0xFF)

        console.log('sublistTotalCount: ', id, writeData.number, writeData.items.length);

        for(let j = 0;j<writeData.number;j++){
            let data = writeData.items[j]
            let lowWord = 0;
            let highWord = 0;
            let uint32Value = 0
            if(j == 5 ){
                lowWord |= data.type;                          // 低3位：type
                lowWord |= (data.reserved << 3);               // 接下来3位：reserved
                lowWord |= ((data.max_current_50ma * 20)<< 9);           // 接下来10位：voltage_50mv
                
                // 3. 组合高16位：reserved1(6) + current_10ma(10)
                // console.log(data.max_voltage_100mv);
                
                highWord |= (data.max_voltage_100mv * 10);                    // 低6位：reserved1
                highWord |= ((data.min_voltage_100mv * 10) << 8);          // 接下来10位：current_10ma

            }else if(j == 6){
                lowWord |= data.type;                          // 低3位：type
                lowWord |= (data.reserved << 3);               // 接下来3位：reserved
                lowWord |= ((data.max_current15V_10ma * 100)<< 6);           // 接下来10位：voltage_50mv
                // console.log("max_current_50ma",data.max_current15V_10ma,(data.max_current15V_10ma  / 0.01));

                // 3. 组合高16位：reserved1(6) + current_10ma(10)
                
                highWord |= (data.reserved1);                    // 低6位：reserved1
                highWord |= ((data.max_current20V_10ma * 100) << 6);          // 接下来10位：current_10ma
            }else if(j == 8){
                lowWord |= data.type;                          // 低3位：type
                lowWord |= (data.reserved << 3);               // 接下来3位：reserved
                lowWord |= ((data.max_voltage_100mv * 10)<< 7);           // 接下来10位：voltage_50mv

                // 3. 组合高16位：reserved1(6) + current_10ma(10)
                
                highWord |= (data.min_voltage_100mv * 10);                    // 低6位：reserved1
                highWord |= ((data.power ) << 8);          // 接下来10位：current_10ma
            }else{
                lowWord |= data.type;                          // 低3位：type
                lowWord |= (data.reserved << 3);               // 接下来3位：reserved
                lowWord |= ((data.voltage_50mv * 20 )<< 6);           // 接下来10位：voltage_50mv

                // 3. 组合高16位：reserved1(6) + current_10ma(10)
                // console.log("data.current_10ma",data.current_10ma,(data.current_10ma * 100));
                
                highWord |= data.reserved1;                    // 低6位：reserved1
                highWord |= ((data.current_10ma * 100) << 6);          // 接下来10位：current_10ma

                // 4. 组合为32位整数（低16位 + 高16位）
                // uint32Value = (highWord << 16) | lowWord;
            }

                // 4. 组合为32位整数（低16位 + 高16位）
                uint32Value = (highWord << 16) | lowWord
            // switch(data.type){
            //     case 0:
            //         uint32Value = 0
            //     break;
            //     case 1:
            //     case 3:
            //         lowWord |= data.type;                          // 低3位：type
            //         lowWord |= (data.reserved << 3);               // 接下来3位：reserved
            //         lowWord |= ((data.voltage_50mv / 0.05 )<< 6);           // 接下来10位：voltage_50mv

            //         // 3. 组合高16位：reserved1(6) + current_10ma(10)
                    
            //         highWord |= data.reserved1;                    // 低6位：reserved1
            //         highWord |= (data.current_10ma / 0.01 << 6);          // 接下来10位：current_10ma

            //         // 4. 组合为32位整数（低16位 + 高16位）
            //         uint32Value = (highWord << 16) | lowWord;
            //     break;
            //     case 2:
            //         lowWord |= data.type;                          // 低3位：type
            //         lowWord |= (data.reserved << 3);               // 接下来3位：reserved
            //         lowWord |= ((data.max_current_50ma / 0.05)<< 9);           // 接下来10位：voltage_50mv

            //         // 3. 组合高16位：reserved1(6) + current_10ma(10)
                    
            //         highWord |= (data.max_voltage_100mv / 0.1);                    // 低6位：reserved1
            //         highWord |= ((data.min_voltage_100mv / 0.1) << 8);          // 接下来10位：current_10ma

            //         // 4. 组合为32位整数（低16位 + 高16位）
            //         uint32Value = (highWord << 16) | lowW
            //     break;
            //     case 4:
            //         lowWord |= data.type;                          // 低3位：type
            //         lowWord |= (data.reserved << 3);               // 接下来3位：reserved
            //         lowWord |= ((data.max_voltage_100mv / 0.1) << 7);           // 接下来10位：voltage_50mv

            //         // 3. 组合高16位：reserved1(6) + current_10ma(10)
                    
            //         highWord |= (data.min_voltage_100mv / 0.1);                    // 低6位：reserved1
            //         highWord |= (power_w << 8);          // 接下来10位：current_10ma

            //         // 4. 组合为32位整数（低16位 + 高16位）
            //         uint32Value = (highWord << 16) | lowW
            //     break;
            //     default:
            //         break
            // }

            cmd.push(uint32Value & 0xFF)
            cmd.push((uint32Value >> 8) & 0xFF)
            cmd.push((uint32Value >> 16) & 0xFF)
            cmd.push((uint32Value >> 24) & 0xFF)
        }
        if(!this.bleBool){
            cmd.push(0x00);
            // 添加0xAA处理
            cmd = GlobalFunction.add0xAA(cmd);
            
            return new Uint8Array(GlobalFunction.processHexArray(cmd));
        }
        return cmd
        
    }
    ProgrammableREADCmd(id){
        let cmd = [];
        let lengthD = 0x02;
        if(this.bleBool){
            cmd.push(0x12);
        }else{
            cmd.push(0x00);
            cmd.push(0xAA);
            cmd.push(0x12);
            cmd.push(lengthD & 0xFF);
        }
        cmd.push(0xD8);
        cmd.push(id & 0xFF)
        if(!this.bleBool){
            cmd.push(0x00);
            // 添加0xAA处理
            cmd = GlobalFunction.add0xAA(cmd);
            // console.log("0xD8",GlobalFunction.processHexArray(cmd));
            
            return new Uint8Array(GlobalFunction.processHexArray(cmd));
        }
        return cmd
        
    }
    ProgrammableChangeCmd(id,changeData,isLast,removeFlag = 0){
        
        let cmd = [];
        if(this.bleBool){
            cmd.push(0x12);
        }else{
            cmd.push(0x00);
            cmd.push(0xAA);
            cmd.push(0x12);
            cmd.push(21 & 0xFF);
        }
        cmd.push(0xD6);
        cmd.push(id & 0xFF);

        const encoder = new TextEncoder();
        let names =  encoder.encode(changeData.name);
        for(let i = 0;i<16;i++){
            // cmd.push((names >> i*8) & 0xFF)
            cmd.push((i < names.length ? names[i] : 0) & 0xFF);

        }
        cmd.push(changeData.num & 0xFF)
        cmd.push(isLast & 0xFF)
        cmd.push(removeFlag)

        if(!this.bleBool){
            cmd.push(0x00);
            // 添加0xAA处理
            cmd = GlobalFunction.add0xAA(cmd);
            return new Uint8Array(GlobalFunction.processHexArray(cmd));
        }
        return cmd
        
    }
    ProgrammableWriteCmd(id,writeData){ 
        let cmd = [];
        let lengthD = (writeData.length * 12) + 2
        if(this.bleBool){
            cmd.push(0x12);
        }else{
            cmd.push(0x00);
            cmd.push(0xAA);
            cmd.push(0x12);
            cmd.push(lengthD & 0xFF);
        }
        cmd.push(0xDA);
        cmd.push(id & 0xFF);

        // console.log(id,writeData.length,writeData);
        
        for(let j = 0;j<writeData.length;j++){
            // let j = i + (index * 16)
            if(j == writeData.length - 1 && writeData[j].S == 0){
                cmd.push((writeData[j].V ) & 0xFF)
                cmd.push(((writeData[j].V ) >> 8) & 0xFF)
                cmd.push(((writeData[j].V ) >> 16) & 0xFF)
                cmd.push(((writeData[j].V ) >> 24) & 0xFF)

                cmd.push((writeData[j].A ) & 0xFF)
                cmd.push(((writeData[j].A ) >> 8) & 0xFF)
                cmd.push(((writeData[j].A ) >> 16) & 0xFF)
                cmd.push(((writeData[j].A ) >> 24) & 0xFF)
            }else{
                cmd.push((writeData[j].V * 1000) & 0xFF)
                cmd.push(((writeData[j].V * 1000) >> 8) & 0xFF)
                cmd.push(((writeData[j].V * 1000) >> 16) & 0xFF)
                cmd.push(((writeData[j].V * 1000) >> 24) & 0xFF)

                cmd.push((writeData[j].A * 1000) & 0xFF)
                cmd.push(((writeData[j].A * 1000) >> 8) & 0xFF)
                cmd.push(((writeData[j].A * 1000) >> 16) & 0xFF)
                cmd.push(((writeData[j].A * 1000) >> 24) & 0xFF)
            }

            cmd.push((writeData[j].S * 10) & 0xFF)
            cmd.push(((writeData[j].S * 10) >> 8) & 0xFF)
            cmd.push(((writeData[j].S * 10) >> 16) & 0xFF)
            cmd.push(((writeData[j].S * 10) >> 24) & 0xFF)
            
        }

        if(!this.bleBool){
            cmd.push(0x00);
            // 添加0xAA处理
            cmd = GlobalFunction.add0xAA(cmd);
            // console.log(GlobalFunction.processHexArray(cmd));
            return new Uint8Array(GlobalFunction.processHexArray(cmd));
        }
        return cmd
    }

    ProgrammableConnectCmd(data){
        let cmd = [];
        let lengthD = Object.keys(data).length + 1;
        if(this.bleBool){
            cmd.push(0x12);
        }else{
            cmd.push(0x00);
            cmd.push(0xAA);
            cmd.push(0x12);
            cmd.push(lengthD & 0xFF);
        }
        cmd.push(0xE2);
        cmd.push(data.remoteCon & 0xFF);
        cmd.push(data.programControl & 0xFF);
        cmd.push(data.output & 0xFF);
        cmd.push(data.model & 0xFF);

        if(!this.bleBool){
            cmd.push(0x00);
            cmd = GlobalFunction.add0xAA(cmd);
            return new Uint8Array(GlobalFunction.processHexArray(cmd));
        }
        return cmd
        
    }
    pdoConnectCmd(data){
        let cmd = [];
        if(this.bleBool){
            cmd.push(0x12);
        }else{
            cmd.push(0x00);
            cmd.push(0xAA);
            cmd.push(0x12);
            cmd.push(0x07 & 0xFF);
        }
        cmd.push(0xE8);

        cmd.push(data.remoteCon & 0xFF);
       
        cmd.push(data.pdoIndex & 0xFF);
        cmd.push((data.pdoIndex >> 8) & 0xFF );
        
        cmd.push(data.updateBool & 0xFF);
        cmd.push(data.output & 0xFF);
        cmd.push(data.model & 0xFF);

        if(!this.bleBool){
            cmd.push(0x00);
            cmd = GlobalFunction.add0xAA(cmd);
            return new Uint8Array(GlobalFunction.processHexArray(cmd));
        }
        return cmd
        
    }
    chargeConnectCmd(data){
        let cmd = [];
        // console.log(data);
        
        let lengthD = Object.keys(data).length + 3;
        if(this.bleBool){
            cmd.push(0x12);
        }else{
            cmd.push(0x00);
            cmd.push(0xAA);
            cmd.push(0x12);
            cmd.push(lengthD & 0xFF);
        }
        cmd.push(0xEE);
        cmd.push(data.remoteCon & 0xFF);
        cmd.push(data.batteryType & 0xFF);

        cmd.push(data.capacityVoltage & 0xFF);
        cmd.push((data.capacityVoltage >> 8) & 0xFF );

        cmd.push(data.cells & 0xFF);

        cmd.push(data.current & 0xFF);
        cmd.push((data.current >> 8) & 0xFF );

        cmd.push(data.output & 0xFF);
        cmd.push(data.model & 0xFF);


        if(!this.bleBool){
            cmd.push(0x00);
            cmd = GlobalFunction.add0xAA(cmd);
            return new Uint8Array(GlobalFunction.processHexArray(cmd));
        }
        return cmd
        
    }
    
    setLanguage(index){
        let cmd = [];
        if(this.bleBool){
            cmd.push(0x12);
        }else{
            cmd.push(0x00);
            cmd.push(0xAA);
            cmd.push(0x12);
            cmd.push(0x02);
        }
        cmd.push(0xA2);
        cmd.push(index & 0xFF);
        

        if(!this.bleBool){
            cmd.push(0x00);
            cmd = GlobalFunction.add0xAA(cmd);
            return new Uint8Array(GlobalFunction.processHexArray(cmd));
        }
        return cmd
    }
}