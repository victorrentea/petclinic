package victor.training.petclinic.rest;

import java.time.LocalDate;

import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;

import victor.training.petclinic.domain.Pet;
import victor.training.petclinic.domain.Visit;

/** Answers 400 for a visit dated outside {@link Visit#dateOutOfRange}, before anything is written. */
final class VisitDateGuard {

    private VisitDateGuard() {
    }

    static void requireInRange(LocalDate date, Pet pet) {
        Visit.dateOutOfRange(date, pet.getBirthDate()).ifPresent(why -> {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, why);
        });
    }
}
