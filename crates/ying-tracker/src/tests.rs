use super::*;
#[test]
fn acquire_follow_lose_and_recover() {
    let reference = image::open("../../examples/card.png").unwrap().into_luma8();
    let file = ying_compiler::compile(674, 372, &reference).unwrap();
    let mut engine = Engine::default();
    for n in [0, 4, 5, 16, 17, file.len() - 1] {
        assert!(engine.add(&file[..n]).is_err())
    }
    assert!(ying_compiler::compile(80, 80, &[0; 6400]).is_err());
    engine.add(&file).unwrap();
    engine
        .add(include_bytes!("../../../examples/card.ying"))
        .unwrap();
    let frame = image::open("../../examples/test-card.png")
        .unwrap()
        .resize_exact(540, 960, image::imageops::FilterType::Triangle)
        .into_luma8();
    let mut data = frame.as_raw().clone();
    for i in 0..10 {
        let result = engine.process(540, 960, &data, i as f64 * 33., 80, 1159.);
        assert_eq!(result.len(), 54);
        for (id, hit) in result.chunks_exact(27).enumerate() {
            assert_eq!(hit[0], id as f64);
            assert!(hit.iter().all(|x| x.is_finite()));
            assert!((hit[3] - 157. - i as f64).abs() < 8.);
            assert!((hit[8] - 622.).abs() < 8.);
            assert!(hit[25] < 0.);
        }
        for row in data.chunks_mut(540) {
            row.rotate_right(1)
        }
    }
    data.fill(0);
    assert!(engine.process(540, 960, &data, 350., 80, 1159.).is_empty());
    assert!(engine.process(540, 960, &data, 383., 80, 1159.).is_empty());
    assert_eq!(engine.process(540, 960, &frame, 416., 80, 1159.).len(), 54);
}
#[test]
fn reject_flat_or_invalid_frames() {
    let mut engine = Engine::default();
    engine
        .add(include_bytes!("../../../examples/card.ying"))
        .unwrap();
    assert!(engine.process(640, 480, &[], 0., 60, 480.).is_empty());
    assert!(engine
        .process(640, 480, &vec![128; 640 * 480], 0., 60, 480.)
        .is_empty());
}

#[test]
fn reject_corrupted_metadata_and_descriptors() {
    let bytes = include_bytes!("../../../examples/card.ying");
    for (offset, invalid) in [
        (0, 0),
        (4, 2),
        (5, 8193),
        (9, 0),
        (13, u32::MAX),
        (17, f32::NAN.to_bits()),
        (21, f32::INFINITY.to_bits()),
        (25, 0),
    ] {
        let mut file = bytes.to_vec();
        file[offset..offset + 4].copy_from_slice(&invalid.to_le_bytes());
        assert!(Target::read(&file).is_err(), "offset {offset}");
    }
    let mut file = bytes.to_vec();
    file[29] ^= 1;
    assert!(Target::read(&file).is_err());
}

#[test]
fn reject_unrelated_textures_and_handle_orientation_changes() {
    let mut engine = Engine::default();
    engine
        .add(include_bytes!("../../../examples/card.ying"))
        .unwrap();
    let distractor = image::open("../../examples/face1.jpeg")
        .unwrap()
        .resize_exact(360, 360, image::imageops::FilterType::Triangle)
        .into_luma8();
    assert!(engine
        .process(360, 360, &distractor, 0., 48, 430.)
        .is_empty());
    let mut seed = 1234u32;
    for i in 1..=6 {
        let data: Vec<u8> = (0..320 * 240)
            .map(|_| {
                seed = seed.wrapping_mul(1664525).wrapping_add(1013904223);
                (seed >> 24) as u8
            })
            .collect();
        assert!(engine
            .process(320, 240, &data, i as f64 * 33., 80, 300.)
            .is_empty());
    }
    let photo = image::open("../../examples/test-card.png")
        .unwrap()
        .resize_exact(540, 960, image::imageops::FilterType::Triangle)
        .into_luma8();
    for (i, view) in [
        photo.clone(),
        image::imageops::rotate90(&photo),
        image::imageops::rotate180(&photo),
        image::imageops::rotate270(&photo),
    ]
    .iter()
    .enumerate()
    {
        let (w, h) = view.dimensions();
        let mut hit = vec![];
        for j in 0..2 {
            hit = engine.process(
                w as usize,
                h as usize,
                view,
                300. + (2 * i + j) as f64 * 33.,
                80,
                1159.,
            );
            if !hit.is_empty() {
                break;
            }
        }
        assert_eq!(hit.len(), 27, "rotation {i}");
        let (x, y) = [(157., 512.), (448., 157.), (383., 448.), (512., 383.)][i];
        assert!(
            (hit[3] - x).hypot(hit[4] - y) < 15.,
            "rotation {i}: {:?}",
            &hit[3..11]
        );
    }
}
