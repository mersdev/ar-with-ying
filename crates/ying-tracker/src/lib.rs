use nalgebra::{Matrix3 as M, SMatrix, SVector, UnitQuaternion as Q, Vector2 as V, Vector3 as T};
use ying_core::*;
mod flow;
type Pair = (V<f64>, V<f64>);
fn match_points(t: &Target, features: &[Feature], pairs: &mut Vec<Pair>) {
    pairs.clear();
    for f in features {
        let key = f.bits.count_ones();
        let start = t.points.partition_point(|p| p.bits.count_ones() + 32 < key);
        let mut best = 33;
        let mut second = 40;
        let mut hit = None;
        for p in &t.points[start..] {
            if p.bits.count_ones() > key + 32 {
                break;
            }
            let dist = (p.bits ^ f.bits).count_ones();
            if dist < best {
                second = best;
                best = dist;
                hit = Some(p)
            } else {
                second = second.min(dist)
            }
        }
        if let Some(p) = hit.filter(|_| best * 100 < second * 94) {
            let a = V::new((p.x / t.w - 0.5) as f64, ((p.y - t.h * 0.5) / t.w) as f64);
            pairs.push((a, V::new(f.x as f64, f.y as f64)))
        }
    }
}
fn project(h: &M<f64>, p: V<f64>) -> V<f64> {
    let v = h * p.push(1.);
    v.xy() / v.z
}
fn fit(points: impl Iterator<Item = Pair>) -> Option<M<f64>> {
    let mut a = SMatrix::<f64, 8, 8>::zeros();
    let mut b = SVector::<f64, 8>::zeros();
    for (p, q) in points {
        let (x, y, u, v) = (p.x, p.y, q.x, q.y);
        for (row, rhs) in [
            ([x, y, 1., 0., 0., 0., -x * u, -y * u], u),
            ([0., 0., 0., x, y, 1., -x * v, -y * v], v),
        ] {
            let r = SVector::<f64, 8>::from(row);
            a += r * r.transpose();
            b += r * rhs
        }
    }
    let h = a.lu().solve(&b)?;
    Some(M::new(h[0], h[1], h[2], h[3], h[4], h[5], h[6], h[7], 1.))
}
fn robust(pairs: &mut Vec<Pair>, search: bool) -> Option<M<f64>> {
    let n = pairs.len();
    if n < 6 {
        return None;
    }
    let mut seed = 137usize;
    let mut pick = || {
        seed = seed.wrapping_mul(1664525).wrapping_add(1013904223) & 0xffffffff;
        pairs[(seed >> 8) % n]
    };
    let mut best = None;
    let mut score = 5.;
    // Seed sparse acquisitions with two-point similarity hypotheses.
    for i in 0..if search { 1600 } else { 40 } {
        let h = if search && i < 1000 {
            let (p, q) = pick();
            let (u, v) = pick();
            let a = u - p;
            let b = v - q;
            if a.norm_squared() < 0.01 || b.norm_squared() < 100. {
                continue;
            }
            let s = a.dot(&b) / a.norm_squared();
            let t = a.perp(&b) / a.norm_squared();
            M::new(
                s,
                -t,
                q.x - s * p.x + t * p.y,
                t,
                s,
                q.y - t * p.x - s * p.y,
                0.,
                0.,
                1.,
            )
        } else {
            let Some(h) = fit((0..4).map(|_| pick())) else {
                continue;
            };
            if h.fixed_view::<2, 2>(0, 0).determinant() < 100.
                || h[(2, 0)].abs() > 1.5
                || h[(2, 1)].abs() > 1.5
            {
                continue;
            }
            h
        };
        let value = pairs
            .iter()
            .map(|&(p, q)| (1. - (project(&h, p) - q).norm_squared() / 25.).max(0.))
            .sum::<f64>();
        if value > score {
            best = Some(h);
            score = value;
            if value > n as f64 * 0.9 {
                break;
            }
        }
    }
    let mut h = best?;
    for threshold in [25., 16.] {
        pairs.retain(|&(p, q)| (project(&h, p) - q).norm_squared() < threshold);
        if pairs.len() < 6 {
            return None;
        }
        h = fit(pairs.iter().copied())?
    }
    Some(h)
}
#[derive(Clone, Copy)]
struct Pose {
    r: Q<f64>,
    t: T<f64>,
}
impl Pose {
    fn estimate(h: M<f64>, k: M<f64>, points: &[Pair]) -> Option<Self> {
        let m = k.try_inverse()? * h;
        let x = m.column(0);
        let y = m.column(1);
        let z = x.cross(&y).try_normalize(1e-8)?;
        let r = Q::from_rotation_matrix(&nalgebra::Rotation3::from_matrix_unchecked(
            M::from_columns(&[x.normalize(), z.cross(&x.normalize()), z]),
        ));
        let mut pose = Self {
            r,
            t: m.column(2) * (2. / (x.norm() + y.norm())),
        };
        // Minimize pixel error with a six-parameter camera-space update.
        for _ in 0..5 {
            let mut a = SMatrix::<f64, 6, 6>::zeros();
            let mut b = SVector::<f64, 6>::zeros();
            for &(p, q) in points {
                let v = pose.r * p.push(0.);
                let u = v + pose.t;
                if u.z <= 0.01 {
                    return None;
                }
                let d = k[(0, 0)] / u.z;
                let j = SMatrix::<f64, 2, 3>::new(d, 0., -d * u.x / u.z, 0., d, -d * u.y / u.z);
                let mut full = SMatrix::<f64, 2, 6>::zeros();
                full.fixed_columns_mut::<3>(0).copy_from(&j);
                full.fixed_columns_mut::<3>(3)
                    .copy_from(&(-j * v.cross_matrix()));
                a += full.transpose() * full;
                b += full.transpose() * (q - (k * u).xy() / u.z)
            }
            let delta = a.lu().solve(&b)?;
            pose.t += delta.fixed_rows::<3>(0);
            pose.r = Q::from_scaled_axis(delta.fixed_rows::<3>(3).into_owned()) * pose.r;
            if delta.norm_squared() < 1e-10 {
                break;
            }
        }
        let rot = pose.r.to_rotation_matrix().into_inner();
        let reproj = k * M::from_columns(&[
            rot.column(0).into_owned(),
            rot.column(1).into_owned(),
            pose.t,
        ]);
        let err = points
            .iter()
            .map(|&(p, q)| (project(&reproj, p) - q).norm_squared())
            .sum::<f64>();
        (err < 25. * points.len() as f64 && pose.t.z > 0. && rot[(2, 2)] > 0.1).then_some(pose)
    }
}
#[derive(Default)]
struct Filter {
    last: Option<(Pose, f64)>,
    speed: f64,
}
impl Filter {
    fn smooth(&mut self, mut pose: Pose, time: f64) -> Pose {
        if let Some((prev, t)) = self.last {
            let dt = ((time - t) / 1000.).clamp(0.001, 0.2);
            let alpha = |hz: f64| 1. / (1. + 1. / (std::f64::consts::TAU * hz * dt));
            let speed = ((pose.t - prev.t).norm() + pose.r.angle_to(&prev.r) * 0.2) / dt;
            self.speed += alpha(1.) * (speed - self.speed);
            let a = alpha(1.5 + 3. * self.speed);
            pose.t = prev.t.lerp(&pose.t, a);
            pose.r = prev.r.slerp(&pose.r, a)
        }
        self.last = Some((pose, time));
        pose
    }
}
#[derive(Default)]
pub struct Engine {
    targets: Vec<Track>,
    intermediate: Gray,
    prev: [Gray; 3],
    next: [Gray; 3],
    detector: Detector,
    features: Vec<Feature>,
    frame: usize,
}
struct Track {
    target: Target,
    pairs: Vec<Pair>,
    filter: Filter,
    recovering: bool,
}
impl Engine {
    pub fn add(&mut self, bytes: &[u8]) -> Result<(), &'static str> {
        self.targets.push(Track {
            target: Target::read(bytes)?,
            pairs: vec![],
            filter: Filter::default(),
            recovering: false,
        });
        Ok(())
    }
    pub fn process(
        &mut self,
        w: usize,
        h: usize,
        data: &[u8],
        time: f64,
        budget: usize,
        focal: f64,
    ) -> Vec<f64> {
        if !(32..=4096).contains(&w)
            || !(32..=4096).contains(&h)
            || data.len() != w * h
            || !time.is_finite()
            || !focal.is_finite()
            || focal <= 0.
        {
            return vec![];
        }
        let k = M::new(
            focal,
            0.,
            w as f64 / 2.,
            0.,
            focal,
            h as f64 / 2.,
            0.,
            0.,
            1.,
        );
        self.next[0].set(w, h, data);
        for i in 1..3 {
            let (a, b) = self.next.split_at_mut(i);
            b[0].resize(&a[i - 1], 2.)
        }
        self.features.clear();
        let mut out = Vec::with_capacity(self.targets.len() * 27);
        for (id, tr) in self.targets.iter_mut().enumerate() {
            let pairs = &mut tr.pairs;
            if self.prev[0].w != w || self.prev[0].h != h {
                pairs.clear()
            }
            if !pairs.is_empty() {
                pairs.retain_mut(|(_, q)| {
                    if let Some(next) = flow::follow(&self.prev, &self.next, *q) {
                        *q = next;
                        true
                    } else {
                        false
                    }
                });
                if pairs.len() < 6 {
                    tr.recovering = true
                }
            }
            let search = pairs.len() < 6;
            if search {
                pairs.clear();
                if !tr.recovering && !self.frame.is_multiple_of(if budget < 60 { 4 } else { 2 }) {
                    continue;
                }
                if self.features.is_empty() {
                    self.intermediate.resize(&self.next[0], 1.5);
                    self.detector.extract(
                        &self.intermediate,
                        1.5,
                        budget.clamp(32, 120) * 4,
                        &mut self.features,
                    );
                    for (i, g) in self.next.iter().enumerate() {
                        self.detector.extract(
                            g,
                            (1 << i) as f32,
                            budget.clamp(32, 120) * 4,
                            &mut self.features,
                        )
                    }
                }
                match_points(&tr.target, &self.features, pairs);
            }
            let Some(raw) = robust(pairs, search).and_then(|m| Pose::estimate(m, k, pairs)) else {
                pairs.clear();
                tr.recovering = !search;
                tr.filter = Filter::default();
                continue;
            };
            tr.recovering = false;
            if search {
                let rotation = raw.r.to_rotation_matrix().into_inner();
                let map = k * M::from_columns(&[
                    rotation.column(0).into_owned(),
                    rotation.column(1).into_owned(),
                    raw.t,
                ]);
                if let Some(inv) = map.try_inverse() {
                    for f in &self.features {
                        let q = V::new(f.x as f64, f.y as f64);
                        let p = project(&inv, q);
                        if p.x.abs() < 0.48
                            && p.y.abs() < 0.48 * (tr.target.h / tr.target.w) as f64
                            && pairs.iter().all(|&(_, v)| (v - q).norm_squared() > 49.)
                        {
                            pairs.push((p, q))
                        }
                        if pairs.len() >= budget.min(48) {
                            break;
                        }
                    }
                }
            }
            pairs.truncate(budget.clamp(12, 120));
            let pose = tr.filter.smooth(raw, time);
            let r = pose.r.to_rotation_matrix().into_inner();
            let plane =
                k * M::from_columns(&[r.column(0).into_owned(), r.column(1).into_owned(), pose.t]);
            let ratio = tr.target.h as f64 / tr.target.w as f64;
            let corners = [(-0.5, -0.5), (0.5, -0.5), (0.5, 0.5), (-0.5, 0.5)]
                .map(|(x, y)| project(&plane, V::new(x, y * ratio)));
            if !corners.iter().all(|v| v.norm() < (w + h) as f64 * 3.) {
                pairs.clear();
                continue;
            }
            out.extend([id as f64, pairs.len() as f64, ratio]);
            for p in corners {
                out.extend([p.x, p.y])
            }
            let mut matrix = pose.r.to_homogeneous();
            matrix.fixed_view_mut::<3, 1>(0, 3).copy_from(&pose.t);
            for i in [1, 2] {
                matrix.row_mut(i).neg_mut();
                matrix.column_mut(i).neg_mut()
            }
            out.extend(matrix.as_slice())
        }
        std::mem::swap(&mut self.prev, &mut self.next);
        self.frame += 1;
        out
    }
}

#[cfg(test)]
mod tests;
