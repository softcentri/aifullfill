# 🔔 แจ้งเตือนการเชื่อมต่อ License ของ `MovieStudio Portable` เข้ากับ `aifullfill.com`

เอกสารนี้สร้างขึ้นเพื่อแจ้งรายละเอียดการเชื่อมต่อระบบตรวจสอบสิทธิ์ (License + Device Lock) จาก **`MovieStudio_Portable`** มายังโปรเจกต์ **`014_aifullfill`** สำหรับนำไปอัปเดตหน้าเว็บ `aifullfill.com` ค่ะ

---

## 1. สิ่งที่ `MovieStudio_Portable` เรียกใช้งานแล้ว

`MovieStudio_Portable/engine/license_manager.js` เชื่อมต่อกับ API ที่มีอยู่แล้วของ `aifullfill.com`:

- **Endpoint:** `POST https://aifullfill.com/api/v1/mcp/verify`
- **Payload ที่ส่งมา:**
  ```json
  {
    "apiKey": "<AIFULLFILL_API_KEY ของผู้ใช้>",
    "toolName": "moviestudio-portable",
    "deviceId": "<SHA-256 HWID 24 ตัวอักษรของเครื่องผู้ใช้>",
    "deviceName": "<ชื่อเครื่อง (hostname)>"
  }
  ```
- **การทำงานฝั่ง Portable:**
  - ตรวจสอบ `user_api_keys` (`is_active`), `user_subscriptions` (`status = 'active'` และ `current_period_end > now`), `allowed_tools` (`moviestudio-portable`), และ `max_devices` (ล็อกจำนวนเครื่อง)
  - มี Offline Grace Cache 12 ชั่วโมง หากเคยตรวจสอบผ่านแล้วและยังไม่หมดอายุ
  - ล็อกทุก API หลักของ `MovieStudio_Portable` จนกว่าผู้ใช้จะกรอก API Key และผ่านการตรวจสอบจาก `aifullfill.com`

---

## 2. จุดที่ควรอัปเดตเพิ่มเติมบนเว็บ `014_aifullfill`

1. **เพิ่มรายการ Tool `moviestudio-portable` ใน UI จัดการสิทธิ์ (`allowed_tools`):**
   - ในหน้า Admin จัดการผู้ใช้/API Key (ถ้ามีตัวเลือก `allowed_tools`) ให้เพิ่มตัวเลือก `"moviestudio-portable"` เพื่อให้แอดมินเปิด/ปิดสิทธิ์การใช้งานตัว Portable แยกได้ (หาก `allowed_tools` เป็นค่าว่าง ระบบ `/api/v1/mcp/verify` จะอนุญาตทุกเครื่องมือที่มีแพ็กเกจ Active อยู่แล้ว)
2. **เพิ่มการ์ดดาวน์โหลด `MovieStudio Portable` ในหน้า `/tools` (`app/tools/page.tsx`):**
   - เพิ่มปุ่มดาวน์โหลดไฟล์ `.zip` ของ `MovieStudio_Portable` และแนะนำให้ผู้ใช้ก๊อปปี้ **API Key** จากหน้า `/dashboard` ไปวางตอนเปิดโปรแกรมครั้งแรก
   - ผู้ใช้สามารถกด **รีเซ็ตอุปกรณ์ (Reset Devices)** ได้จากหน้า `/dashboard` ผ่าน `/api/v1/mcp/devices/reset` ที่ระบบมีอยู่แล้วเมื่อเปลี่ยนเครื่องใหม่ค่ะ
3. **ตัวแปรสภาพแวดล้อม (ถ้าทดสอบ Local):**
   - ฝั่ง `MovieStudio_Portable` ใช้ค่าเริ่มต้น `https://aifullfill.com` (ปรับเปลี่ยนได้ผ่าน env `AIFULLFILL_URL`)
