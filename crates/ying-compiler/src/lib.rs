use ying_core::*;
pub fn compile(w: usize, h: usize, data: &[u8]) -> Result<Vec<u8>, &'static str> {
    if !(32..=8192).contains(&w) || !(32..=8192).contains(&h) || w * h != data.len() {
        return Err("invalid grayscale image dimensions");
    }
    let mut g = Gray::default();
    g.set(w, h, data);
    let mut d = Detector::default();
    let mut features = vec![];
    let mut scale = 1.;
    while g.w.min(g.h) >= 36 && scale <= 256. {
        d.extract(&g, scale, 180, &mut features);
        let mut next = Gray::default();
        next.resize(&g, 1.25);
        g = next;
        scale *= 1.25;
    }
    if features.len() < 6 {
        return Err("too few corners");
    }
    features.sort_by_key(|p| p.bits.count_ones());
    let mut out = b"YING\x01".to_vec();
    for n in [w, h, features.len()] {
        out.extend((n as u32).to_le_bytes())
    }
    for p in features {
        for z in [p.x, p.y, p.scale] {
            out.extend(z.to_le_bytes())
        }
        out.extend(p.bits.to_le_bytes());
        out.extend(p.patch);
        out.push(p.bits.count_ones() as u8)
    }
    Ok(out)
}
