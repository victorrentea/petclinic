package victor.training.petclinic.rest;

import jakarta.servlet.http.HttpServletResponse;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.io.IOException;

@RestController
@RequestMapping("/")
public class RootRestController {

    private final String servletContextPath;

    public RootRestController(@Value("#{servletContext.contextPath}") String servletContextPath) {
        this.servletContextPath = servletContextPath;
    }

    @RequestMapping("/")
    public void redirectToSwagger(HttpServletResponse response) throws IOException {
        response.sendRedirect(servletContextPath + "/swagger-ui/index.html");
    }

}
