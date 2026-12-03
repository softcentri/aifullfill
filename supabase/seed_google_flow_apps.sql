-- ==============================================================================
-- Seed: 5 Google Flow Apps (mcp_servers)
-- เพิ่มแอป Google Flow ทั้ง 5 ตัวเข้าระบบ App Catalog โดยตั้ง slug ให้ตรงกับ Google Flow
-- หมายเหตุ: หลังรันแล้ว สามารถเข้าไปใส่ลิงก์ Google Flow, ราคา และอัปโหลดปก 1:1 ได้ที่ /admin/apps
-- ==============================================================================

INSERT INTO public.mcp_servers (
  slug, name, description, app_type, category, download_url,
  required_tier, is_active, min_version, os, file_size, badge, order_number, price
)
VALUES
  (
    'flow-cinema-studio',
    'AI Cinema Studio (Google Flow)',
    'สตูดิโอสร้างหนังสั้นและซีรีส์ AI ครบวงจรบน Google Flow ด้วย Master Cast และ Cinematic Workflow',
    'web',
    'AI Video Studio',
    '#',
    'standard',
    true,
    '1.0.0',
    'Google Flow (Web)',
    'Cloud Flow',
    'APP',
    10,
    0
  ),
  (
    'flow-viral-story',
    'AI Viral Story (Google Flow)',
    'สตูดิโอสร้างคลิปสั้นไวรัล เรื่องเล่าคติสอนใจ POV และเรื่องสั้นแบ่งตอนบน Google Flow',
    'web',
    'AI Video Studio',
    '#',
    'standard',
    true,
    '1.0.0',
    'Google Flow (Web)',
    'Cloud Flow',
    'HOT',
    11,
    0
  ),
  (
    'flow-talking-pet',
    'Talking Pet Viral (Google Flow)',
    'สร้างคลิปสัตว์เลี้ยงพูดได้สไตล์ไวรัล พร้อมบทพูดและซีนต่อเนื่องอัตโนมัติบน Google Flow',
    'web',
    'AI Video Studio',
    '#',
    'standard',
    true,
    '1.0.0',
    'Google Flow (Web)',
    'Cloud Flow',
    'NEW',
    12,
    0
  ),
  (
    'flow-mutelu-studio',
    'Mutelu Studio (Google Flow)',
    'สตูดิโอสร้างคอนเทนต์สายมูเตลู คำทำนาย และคลิปเสริมดวงแบบครบชุดบน Google Flow',
    'web',
    'AI Video Studio',
    '#',
    'standard',
    true,
    '1.0.0',
    'Google Flow (Web)',
    'Cloud Flow',
    'APP',
    13,
    0
  ),
  (
    'flow-asmr-relax',
    'ASMR & Relax (Google Flow)',
    'สร้างวิดีโอ ASMR & Relaxing Loop ภาพสวยเสียงผ่อนคลายสำหรับ YouTube / TikTok บน Google Flow',
    'web',
    'Video & Media',
    '#',
    'standard',
    true,
    '1.0.0',
    'Google Flow (Web)',
    'Cloud Flow',
    'APP',
    14,
    0
  )
ON CONFLICT (slug) DO UPDATE SET
  name = EXCLUDED.name,
  app_type = EXCLUDED.app_type,
  category = EXCLUDED.category,
  os = EXCLUDED.os,
  updated_at = NOW();
