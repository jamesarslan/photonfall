//! Small, read-only host. Only known build outputs enter the in-memory file map.
use std::{
    collections::HashMap,
    env, fs,
    io::{self, BufRead, BufReader, Read, Write},
    net::{TcpListener, TcpStream},
    path::Path,
    sync::{Arc, Mutex, mpsc},
    thread,
    time::Duration,
};
type Assets = HashMap<String, (&'static str, Vec<u8>)>;

fn mime(path: &str) -> Option<&'static str> {
    Some(match path.rsplit('.').next()? {
        "wasm" => "application/wasm",
        "js" => "text/javascript; charset=utf-8",
        "css" => "text/css; charset=utf-8",
        "svg" => "image/svg+xml",
        "woff2" => "font/woff2",
        "txt" => "text/plain; charset=utf-8",
        "woff" => "font/woff",
        "html" => "text/html; charset=utf-8",
        _ => return None,
    })
}

fn load(root: &Path) -> io::Result<Assets> {
    let mut files = Assets::new();
    for name in ["index.html", "logo.svg", "licenses.txt"] {
        files.insert(
            format!("/{name}"),
            (mime(name).unwrap(), fs::read(root.join(name))?),
        );
    }
    for file in fs::read_dir(root.join("assets"))? {
        let file = file?;
        let name = file.file_name().to_string_lossy().into_owned();
        if !file.file_type()?.is_file() {
            continue;
        }
        if let Some(content_type) = mime(&name) {
            files.insert(
                format!("/assets/{name}"),
                (content_type, fs::read(file.path())?),
            );
        }
    }
    files.insert("/healthz".to_owned(), ("text/plain", b"ok\n".to_vec()));
    Ok(files)
}

fn response<'a>(request: &str, files: &'a Assets) -> (&'static str, &'static str, &'a [u8]) {
    let mut parts = request.split_whitespace();
    let method = parts.next().unwrap_or("");
    let uri = parts.next().unwrap_or("").split('?').next().unwrap_or("");
    if method != "GET" && method != "HEAD" {
        return (
            "405 Method Not Allowed",
            "text/plain",
            b"Method not allowed",
        );
    }
    match files.get(if uri == "/" { "/index.html" } else { uri }) {
        Some((kind, bytes)) => ("200 OK", kind, bytes.as_slice()),
        None => ("404 Not Found", "text/plain", b"Not found"),
    }
}

fn handle(mut stream: TcpStream, files: &Assets) -> io::Result<()> {
    stream.set_read_timeout(Some(Duration::from_secs(3)))?;
    stream.set_write_timeout(Some(Duration::from_secs(6)))?;
    let mut reader = BufReader::new((&stream).take(16_384));
    let mut request = String::new();
    if reader.read_line(&mut request)? == 0 {
        return Ok(());
    }
    let mut header = String::new();
    loop {
        header.clear();
        if reader.read_line(&mut header)? == 0 {
            return Ok(());
        }
        if header == "\r\n" || header == "\n" {
            break;
        }
    }
    let (status, mime, body) = response(&request, files);
    write!(
        stream,
        "HTTP/1.1 {status}\r\nContent-Type: {mime}\r\nContent-Length: {}\r\nAllow: GET, HEAD\r\nConnection: close\r\nCache-Control: no-cache\r\nX-Content-Type-Options: nosniff\r\nReferrer-Policy: no-referrer\r\nContent-Security-Policy: default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; object-src 'none'; frame-ancestors 'none'; base-uri 'none'\r\n\r\n",
        body.len()
    )?;
    if !request.starts_with("HEAD ") {
        stream.write_all(body)?
    }
    Ok(())
}

fn main() -> io::Result<()> {
    let files = Arc::new(load(Path::new("dist"))?);
    let addr = env::var("PHOTONFALL_BIND").unwrap_or_else(|_| "127.0.0.1:8316".to_owned());
    let listener = TcpListener::bind(&addr)?;
    println!("Photonfall at http://{addr}");
    let (send, receive) = mpsc::sync_channel::<TcpStream>(32);
    let receive = Arc::new(Mutex::new(receive));
    for _ in 0..4 {
        let receive = Arc::clone(&receive);
        let files = Arc::clone(&files);
        thread::spawn(move || {
            loop {
                let Ok(stream) = receive.lock().unwrap().recv() else {
                    break;
                };
                let _ = handle(stream, &files);
            }
        });
    }
    for stream in listener.incoming().flatten() {
        if send.send(stream).is_err() {
            break;
        }
    }
    Ok(())
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn serve_exact_assets() {
        let mut files = Assets::new();
        files.insert("/index.html".into(), ("text/html", vec![42]));
        assert_eq!(response("GET /?cpu HTTP/1.1", &files).2, &[42]);
        assert_eq!(response("HEAD / HTTP/1.1", &files).0, "200 OK");
        assert_eq!(
            response("GET /../Cargo.toml HTTP/1.1", &files).0,
            "404 Not Found"
        );
        assert_eq!(
            response("POST / HTTP/1.1", &files).0,
            "405 Method Not Allowed"
        );
        assert_eq!(mime("ray.wasm"), Some("application/wasm"));
    }
}
