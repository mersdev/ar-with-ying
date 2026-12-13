// Pipe tightly packed, 480 x 640 grayscale frames at 30 fps on stdin.
use std::io::{self, Read};
fn main() -> Result<(), Box<dyn std::error::Error>> {
    let mut engine = ying_tracker::Engine::default();
    engine.add(include_bytes!("../../../examples/card.ying"))?;
    let mut frame = vec![0; 480 * 640];
    let mut input = io::stdin().lock();
    let (mut frames, mut hits, mut visible) = (0, 0, false);
    loop {
        match input.read_exact(&mut frame) {
            Ok(()) => {}
            Err(e) if e.kind() == io::ErrorKind::UnexpectedEof => break,
            Err(e) => return Err(e.into()),
        }
        let time = frames as f64 * 1000. / 30.;
        let output = engine.process(
            480,
            640,
            &frame,
            time,
            80,
            320. / (std::f64::consts::PI / 8.).tan(),
        );
        frames += 1;
        if !output.is_empty() {
            hits += 1;
        }
        if output.is_empty() == visible {
            visible = !visible;
            println!(
                "{:.3}s {}",
                time / 1000.,
                if visible { "found" } else { "lost" }
            );
        }
    }
    println!("{hits}/{frames} frames tracked");
    if hits == 0 {
        return Err("no target detected".into());
    }
    Ok(())
}
