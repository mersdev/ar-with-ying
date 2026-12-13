use wasm_bindgen::prelude::*;
#[wasm_bindgen]
pub fn compile(w: usize, h: usize, data: &[u8]) -> Result<Vec<u8>, JsError> {
    ying_compiler::compile(w, h, data).map_err(JsError::new)
}
#[wasm_bindgen]
#[derive(Default)]
pub struct Tracker(ying_tracker::Engine, Vec<u8>);
#[wasm_bindgen]
impl Tracker {
    #[wasm_bindgen(constructor)]
    pub fn new() -> Self {
        Self::default()
    }
    pub fn add(&mut self, target: &[u8]) -> Result<(), JsError> {
        self.0.add(target).map_err(JsError::new)
    }
    pub fn process(
        &mut self,
        w: usize,
        h: usize,
        pixels: &[u8],
        time: f64,
        budget: usize,
        focal: f64,
    ) -> Vec<f64> {
        if pixels.len() == w.saturating_mul(h) {
            return self.0.process(w, h, pixels, time, budget, focal);
        }
        if pixels.len() != w.saturating_mul(h).saturating_mul(4) {
            return vec![];
        }
        self.1.resize(pixels.len() / 4, 0);
        for (value, rgba) in self.1.iter_mut().zip(pixels.chunks_exact(4)) {
            *value =
                ((54 * rgba[0] as u16 + 183 * rgba[1] as u16 + 19 * rgba[2] as u16) >> 8) as u8;
        }
        self.0.process(w, h, &self.1, time, budget, focal)
    }
}
