#[derive(Default)]
pub struct Gray {
    pub w: usize,
    pub h: usize,
    pub data: Vec<u8>,
}
impl Gray {
    pub fn set(&mut self, w: usize, h: usize, pixels: &[u8]) {
        self.w = w;
        self.h = h;
        self.data.clear();
        self.data.extend_from_slice(pixels)
    }
    pub fn resize(&mut self, src: &Gray, f: f32) {
        self.w = (src.w as f32 / f) as usize;
        self.h = (src.h as f32 / f) as usize;
        self.data.clear();
        for y in 0..self.h {
            for x in 0..self.w {
                let a = (x as f32 * f) as usize;
                let b = (y as f32 * f) as usize;
                let i = b * src.w + a;
                let p = &src.data;
                self.data.push(
                    ((p[i] as u16
                        + p[i + 1] as u16
                        + p[i + src.w] as u16
                        + p[i + src.w + 1] as u16)
                        / 4) as u8,
                )
            }
        }
    }
    pub fn at(&self, x: i32, y: i32) -> i32 {
        self.data[y as usize * self.w + x as usize] as i32
    }
}
#[derive(Clone, Copy, Debug)]
pub struct Feature {
    pub x: f32,
    pub y: f32,
    pub scale: f32,
    pub bits: u128,
    pub patch: [u8; 9],
}
const RING: [(i32, i32); 16] = [
    (0, -3),
    (1, -3),
    (2, -2),
    (3, -1),
    (3, 0),
    (3, 1),
    (2, 2),
    (1, 3),
    (0, 3),
    (-1, 3),
    (-2, 2),
    (-3, 1),
    (-3, 0),
    (-3, -1),
    (-2, -2),
    (-1, -3),
];
#[derive(Default)]
pub struct Detector {
    scores: Vec<(i32, i32, i32)>,
    selected: Vec<(i32, i32)>,
}
impl Detector {
    pub fn extract(&mut self, g: &Gray, scale: f32, limit: usize, out: &mut Vec<Feature>) {
        self.scores.clear();
        self.selected.clear();
        for y in 13..g.h as i32 - 13 {
            for x in 13..g.w as i32 - 13 {
                let c = g.at(x, y);
                if (g.at(x + 3, y) - c).abs() < 15 && (g.at(x - 3, y) - c).abs() < 15 {
                    continue;
                }
                if (g.at(x, y + 3) - c).abs() < 15 && (g.at(x, y - 3) - c).abs() < 15 {
                    continue;
                }
                let (mut hi, mut lo, mut score) = (0u32, 0u32, 0);
                for (a, b) in RING {
                    let d = g.at(x + a, y + b) - c;
                    hi = hi * 2 + (d >= 15) as u32;
                    lo = lo * 2 + (d <= -15) as u32;
                    score += d.abs()
                }
                if [hi, lo].iter().any(|m| {
                    let mut v = m | (m << 16);
                    v &= v >> 1;
                    v &= v >> 2;
                    v &= v >> 4;
                    v & (v >> 1) != 0
                }) {
                    self.scores.push((-score, x, y))
                }
            }
        }
        self.scores.sort_unstable();
        for &(_, x, y) in &self.scores {
            if self
                .selected
                .iter()
                .any(|&(a, b)| (a - x).abs() < 5 && (b - y).abs() < 5)
            {
                continue;
            }
            self.selected.push((x, y));
            let (mut mx, mut my) = (0, 0);
            for i in -8..=8 {
                for j in -8..=8 {
                    if i * i + j * j <= 64 {
                        let p = g.at(x + i, y + j);
                        mx += i * p;
                        my += j * p
                    }
                }
            }
            let (s, c) = (my as f32).atan2(mx as f32).sin_cos();
            let mut seed = 739u32;
            let mut offset = || {
                seed = seed.wrapping_mul(1664525).wrapping_add(1013904223);
                (seed >> 16) as f32 / 4096. - 8.
            };
            let mut sample = || {
                let (a, b) = (offset(), offset());
                let u = x + (a * c - b * s).round() as i32;
                let v = y + (a * s + b * c).round() as i32;
                g.at(u, v) + g.at(u + 1, v) + g.at(u, v + 1) + g.at(u + 1, v + 1)
            };
            let mut bits = 0;
            for _ in 0..128 {
                bits = bits * 2 + (sample() < sample()) as u128
            }
            let patch =
                std::array::from_fn(|i| g.at(x + i as i32 % 3 - 1, y + i as i32 / 3 - 1) as u8);
            out.push(Feature {
                x: x as f32 * scale,
                y: y as f32 * scale,
                scale,
                bits,
                patch,
            });
            if self.selected.len() >= limit {
                break;
            }
        }
    }
}
pub struct Target {
    pub w: f32,
    pub h: f32,
    pub points: Vec<Feature>,
}
impl Target {
    pub fn read(bytes: &[u8]) -> Result<Self, &'static str> {
        let bad = "invalid Ying target";
        if bytes.get(..5) != Some(b"YING\x01") || bytes.len() < 17 {
            return Err(bad);
        }
        let number = |i| u32::from_le_bytes(bytes[i..i + 4].try_into().unwrap());
        let (w, h, n) = (number(5), number(9), number(13) as usize);
        if !(32..=8192).contains(&w)
            || !(32..=8192).contains(&h)
            || !(6..=4096).contains(&n)
            || bytes.len() != 17 + n * 38
        {
            return Err(bad);
        }
        let mut points = Vec::with_capacity(n);
        let mut last = 0;
        for i in (17..bytes.len()).step_by(38) {
            let f = |j| f32::from_bits(number(i + j));
            let p = Feature {
                x: f(0),
                y: f(4),
                scale: f(8),
                bits: u128::from_le_bytes(bytes[i + 12..i + 28].try_into().unwrap()),
                patch: bytes[i + 28..i + 37].try_into().unwrap(),
            };
            let key = bytes[i + 37];
            if !(0.0..w as f32).contains(&p.x)
                || !(0.0..h as f32).contains(&p.y)
                || !(1.0..=256.).contains(&p.scale)
                || key < last
                || key != p.bits.count_ones() as u8
            {
                return Err(bad);
            }
            last = key;
            points.push(p)
        }
        Ok(Self {
            w: w as f32,
            h: h as f32,
            points,
        })
    }
}
