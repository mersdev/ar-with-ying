use super::*;
fn sample(g: &Gray, x: f64, y: f64) -> f64 {
    let a = x.fract();
    let b = y.fract();
    let x = x as i32;
    let y = y as i32;
    let row = |j| g.at(x, j) as f64 * (1. - a) + g.at(x + 1, j) as f64 * a;
    row(y) * (1. - b) + row(y + 1) * b
}
pub fn follow(prev: &[Gray; 3], next: &[Gray; 3], p: V<f64>) -> Option<V<f64>> {
    let mut d = V::zeros();
    for i in (0..3).rev() {
        let g = &prev[i];
        let q = p / (1 << i) as f64;
        d *= 2.;
        let inside =
            |v: V<f64>| v.x >= 5. && v.y >= 5. && v.x + 6. < g.w as f64 && v.y + 6. < g.h as f64;
        if !inside(q) {
            if i == 0 {
                return None;
            }
            continue;
        }
        let mut patch = [(0., 0., 0.); 81];
        let (mut a, mut b, mut c) = (0., 0., 0.);
        for (j, item) in patch.iter_mut().enumerate() {
            let x = q.x + (j % 9) as f64 - 4.;
            let y = q.y + (j / 9) as f64 - 4.;
            let u = (sample(g, x + 1., y) - sample(g, x - 1., y)) * 0.5;
            let v = (sample(g, x, y + 1.) - sample(g, x, y - 1.)) * 0.5;
            a += u * u;
            b += u * v;
            c += v * v;
            *item = (sample(g, x, y), u, v)
        }
        let det = a * c - b * b;
        if det < 1000. {
            if i == 0 {
                return None;
            }
            continue;
        }
        for step in 0..8 {
            if !inside(q + d) {
                return None;
            }
            let (mut dx, mut dy, mut err) = (0., 0., 0.);
            for (j, &(val, u, v)) in patch.iter().enumerate() {
                let e = val
                    - sample(
                        &next[i],
                        q.x + d.x + (j % 9) as f64 - 4.,
                        q.y + d.y + (j / 9) as f64 - 4.,
                    );
                dx += e * u;
                dy += e * v;
                err += e.abs()
            }
            let delta = V::new(c * dx - b * dy, a * dy - b * dx) / det;
            d += delta;
            if delta.norm_squared() < 0.001 || step == 7 {
                if i == 0 && err > 81. * 20. {
                    return None;
                }
                break;
            }
        }
    }
    Some(p + d)
}
