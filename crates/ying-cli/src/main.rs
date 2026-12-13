fn main() -> Result<(), Box<dyn std::error::Error>> {
    let mut args = std::env::args_os().skip(1);
    let img =
        image::open(args.next().ok_or("usage: ying-cli image.png output.ying")?)?.into_luma8();
    let file = ying_compiler::compile(img.width() as usize, img.height() as usize, &img)?;
    println!("{} features, {} bytes", (file.len() - 17) / 38, file.len());
    std::fs::write(args.next().ok_or("missing output path")?, file)?;
    Ok(())
}
