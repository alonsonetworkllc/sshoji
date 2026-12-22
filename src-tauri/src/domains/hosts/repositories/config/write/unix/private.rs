use super::*;

fn directory(home: Directory, create: bool) -> Result<Directory, EditError> {
    protected(&home.0, false)?;
    child(&home, ".ssh", create, false)?.ok_or(Stale)
}

/// Check that the reviewed file still occupies a protected, single-link destination.
pub(crate) fn check_destination(
    home: Directory,
    name: &str,
    expected: FileId,
) -> Result<(), EditError> {
    let dir = directory(home, false)?;
    let (file, current) = dir.file(name.as_ref()).map_err(path_error)?;
    let metadata = protected(&file, false)?;
    if metadata.nlink() != 1 || current != expected {
        return Err(Stale);
    }
    Ok(())
}

/// Compare only a regular, user-private destination; never follow a link.
pub(crate) fn existing(home: Directory, name: &str, text: &str) -> Result<Option<bool>, EditError> {
    let dir = match directory(home, false) {
        Err(Stale) => return Ok(None),
        result => result?,
    };
    let (file, _) = match dir.file(name.as_ref()) {
        Err(error) if error.kind() == ErrorKind::NotFound => return Ok(None),
        Err(error) if error.kind() == ErrorKind::PermissionDenied => {
            let stat = statat(&dir.0, name, AtFlags::SYMLINK_NOFOLLOW).map_err(|_| Unsafe)?;
            if rustix::fs::FileType::from_raw_mode(stat.st_mode).is_file() && stat.st_nlink == 1 {
                return Ok(Some(false));
            }
            return Err(Unsafe);
        }
        result => result.map_err(path_error)?,
    };
    let meta = match protected(&file, true) {
        Err(Unsafe) => return Ok(Some(false)),
        result => result?,
    };
    Ok(Some(
        meta.len() == text.len() as u64 && verify_bytes(&file, text).is_ok(),
    ))
}

/// Keep all outputs guarded until the entire set has been written and rechecked.
pub(crate) fn create<const N: usize>(
    home: impl Fn() -> Result<Directory, EditError>,
    outputs: [(&str, &str); N],
) -> Result<(), EditError> {
    let mut pending = Vec::with_capacity(N);
    for (name, text) in outputs {
        if Path::new(name).file_name() != Some(OsStr::new(name)) {
            return Err(Unsafe);
        }
        let dir = directory(home()?, true)?;
        pending.push(Pending::create(dir, name.to_owned(), text)?);
    }
    let current = directory(home()?, false)?;
    fsync(&current.0).map_err(|_| WriteFailed)?;
    for (file, (_, text)) in pending.iter().zip(outputs) {
        file.verify(&current, text)?;
        verify_bytes(&file.file, text)?;
    }
    for mut file in pending {
        file.keep = true;
    }
    Ok(())
}
