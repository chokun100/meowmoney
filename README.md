# น้องแมวสรุปเงิน (เวอร์ชัน Supabase)

แอปสรุปรายรับรายจ่ายน่ารัก ซิงค์ข้อมูลขึ้นเซิร์ฟเวอร์อัตโนมัติด้วย **Supabase** (ฟรี)

## ขั้นตอนการตั้งค่า Supabase (ทำครั้งเดียว)

1. ไปที่ [https://supabase.com](https://supabase.com) สมัครบัญชีฟรี
2. สร้างโปรเจกต์ใหม่ (เลือก Region ใกล้ๆ เช่น Singapore)
3. ไปที่ **SQL Editor** แล้วรันคำสั่งนี้เพื่อสร้างตาราง:

```sql
create table transactions (
  id uuid default gen_random_uuid() primary key,
  user_id uuid references auth.users not null,
  type text not null,
  amount numeric not null,
  category text not null,
  date date not null,
  note text,
  created_at timestamp with time zone default now()
);

-- เปิด Row Level Security
alter table transactions enable row level security;

-- นโยบาย: ผู้ใช้เห็นและจัดการได้เฉพาะข้อมูลของตัวเอง
create policy "Users can manage their own transactions"
  on transactions
  for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
```

4. ไปที่ **Settings → API** คัดลอก:
   - **Project URL**
   - **anon public** key

## วิธีตั้งค่า (ไม่ต้องแก้ไฟล์)
1. Deploy หรือเปิดแอป
2. ครั้งแรกจะมีหน้า **ตั้งค่า Supabase**
3. วาง **Project URL** (https://xxxx.supabase.co) และ **Publishable key**
4. กดบันทึก แล้วสมัคร/เข้าสู่ระบบตามปกติ

แอปจะจำค่าไว้ในเครื่อง ไม่ต้องใส่ซ้ำ


6. (แนะนำ) ไปที่ **Authentication → Providers → Email** แล้วเปิดใช้งาน Email provider

## วิธี Deploy
ทำเหมือนเดิม (Cloudflare Pages / GitHub Pages / Netlify)

## การใช้งาน
- เปิดแอปครั้งแรกจะมีหน้าล็อกอิน
- สมัครสมาชิกด้วยอีเมล + รหัสผ่าน
- ข้อมูลจะซิงค์ขึ้น Supabase อัตโนมัติ
- เปิดบนเครื่องอื่นด้วยอีเมลเดียวกันจะเห็นข้อมูลชุดเดียวกัน

## หมายเหตุ
- แผนฟรีของ Supabase เพียงพอสำหรับการใช้งานส่วนตัวมากๆ
- ข้อมูลปลอดภัยด้วย Row Level Security
- ยังมีปุ่มส่งออก JSON สำรองไว้ได้

สนุกกับการจัดการเงินกับน้องแมวนะคะ! 🐱
