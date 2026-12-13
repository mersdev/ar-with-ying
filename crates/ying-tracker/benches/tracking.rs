use criterion::{criterion_group, criterion_main, Criterion};
use ying_tracker::Engine;
fn bench(c: &mut Criterion) {
    let frame = image::open("../../examples/test-card.png")
        .unwrap()
        .resize_exact(540, 960, image::imageops::FilterType::Triangle)
        .into_luma8();
    let mut e = Engine::default();
    e.add(include_bytes!("../../../examples/card.ying"))
        .unwrap();
    let mut t = 0.;
    let mut tick = || {
        t += 33.;
        e.process(540, 960, &frame, t, 80, 1159.)
    };
    let first = tick();
    assert!(!first.is_empty());
    c.bench_function("540x960 tracking", |b| {
        b.iter(|| assert!(!tick().is_empty()))
    });
}
criterion_group!(benches, bench);
criterion_main!(benches);
